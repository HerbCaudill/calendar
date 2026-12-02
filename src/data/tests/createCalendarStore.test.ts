import { atHour } from "@/lib/dates"
import { describe, expect, it, vi } from "vitest"
import { createCalendarStore } from "../createCalendarStore"
import type { CalendarSource, TaskSource } from "../types"

const source = (): CalendarSource => ({
  listCalendars: vi.fn(async () => [
    {
      id: "herb",
      name: "Herb",
      color: "#2563eb",
      access: "events" as const,
      kind: "mine" as const,
    },
    {
      id: "shane",
      name: "Shane",
      color: "#999",
      access: "freeBusy" as const,
      kind: "person" as const,
    },
  ]),
  listEvents: vi.fn(async () => [
    {
      id: "trip",
      calendarId: "herb",
      title: "Tamariu",
      start: atHour("2026-12-04", 0),
      end: atHour("2026-12-07", 0),
      allDay: true,
    },
  ]),
  listBusy: vi.fn(async () => ({
    shane: [{ start: atHour("2026-12-02", 17), end: atHour("2026-12-02", 18) }],
  })),
})
const tasks: TaskSource = { listSnoozedTasks: async () => [] }

describe("createCalendarStore", () => {
  it("indexes a multi-day event on every day it covers, and not the day it ends", async () => {
    const store = createCalendarStore(source(), tasks)
    await store.ensureDays("2026-12-01", "2026-12-08")
    const { eventsByDay } = store.getSnapshot()
    expect(
      ["2026-12-03", "2026-12-04", "2026-12-06", "2026-12-07"].map(
        d => eventsByDay.get(d)?.length ?? 0,
      ),
    ).toEqual([0, 1, 1, 0])
  })

  it("asks only for free/busy calendars' busy times", async () => {
    const src = source()
    const store = createCalendarStore(src, tasks)
    await store.ensureDays("2026-12-01", "2026-12-02")
    expect(src.listBusy).toHaveBeenCalledWith(["shane"], expect.anything())
    expect(store.getSnapshot().busyByDay.get("2026-12-02")?.shane).toHaveLength(1)
  })

  it("shows events before busy times arrive", async () => {
    const src = source()
    vi.mocked(src.listBusy).mockReturnValue(new Promise(() => {}))
    const store = createCalendarStore(src, tasks)
    void store.ensureDays("2026-11-30", "2026-12-06")
    await vi.waitFor(() =>
      expect(store.getSnapshot().eventsByDay.get("2026-12-04")).toHaveLength(1),
    )
  })

  it("does not fetch weeks it already has", async () => {
    const src = source()
    const store = createCalendarStore(src, tasks)
    await store.ensureDays("2026-12-01", "2026-12-02")
    await store.ensureDays("2026-11-30", "2026-12-06")
    expect(src.listEvents).toHaveBeenCalledTimes(1)
  })

  it("notifies subscribers when data arrives", async () => {
    const store = createCalendarStore(source(), tasks)
    const listener = vi.fn()
    store.subscribe(listener)
    await store.ensureDays("2026-12-01", "2026-12-02")
    expect(listener).toHaveBeenCalled()
  })
})

describe("createCalendarStore with background sync", () => {
  it("reloads the weeks it has when the source reports changes", async () => {
    let notify = () => {}
    const src = {
      ...source(),
      subscribe: (listener: () => void) => ((notify = listener), () => {}),
    }
    const store = createCalendarStore(src, tasks)
    await store.ensureDays("2026-12-01", "2026-12-02")
    vi.mocked(src.listEvents).mockResolvedValueOnce([])
    notify()
    await vi.waitFor(() => expect(store.getSnapshot().eventsByDay.get("2026-12-04")).toEqual([]))
    expect(src.listEvents).toHaveBeenCalledTimes(2)
  })
})

describe("createCalendarStore edits", () => {
  const meeting = {
    id: "meeting",
    calendarId: "herb",
    title: "Meeting",
    start: atHour("2026-12-02", 10),
    end: atHour("2026-12-02", 11),
    allDay: false,
  }
  const editable = () => {
    const src = source()
    vi.mocked(src.listEvents).mockResolvedValue([meeting])
    let finish = () => {}
    let fail: (error: Error) => void = () => {}
    const updateEvent = vi.fn(
      () => new Promise<void>((resolve, reject) => ((finish = resolve), (fail = reject))),
    )
    return { src: { ...src, updateEvent }, finish: () => finish(), fail: (e: Error) => fail(e) }
  }
  const titlesOn = (store: ReturnType<typeof createCalendarStore>, day: string) =>
    store
      .getSnapshot()
      .eventsByDay.get(day)
      ?.map(e => `${e.title} ${e.start.getHours()}`)

  it("shows a move straight away, before the source confirms it", async () => {
    const { src, finish } = editable()
    const store = createCalendarStore(src, tasks)
    await store.ensureDays("2026-11-30", "2026-12-06")
    const moved = { start: atHour("2026-12-03", 14), end: atHour("2026-12-03", 15) }
    const saving = store.updateEvent(meeting, moved, "this")
    expect(titlesOn(store, "2026-12-02")).toEqual([])
    expect(titlesOn(store, "2026-12-03")).toEqual(["Meeting 14"])
    vi.mocked(src.listEvents).mockResolvedValue([{ ...meeting, ...moved }])
    finish()
    await saving
    expect(src.updateEvent).toHaveBeenCalledWith(meeting, moved, "this")
    expect(titlesOn(store, "2026-12-03")).toEqual(["Meeting 14"])
  })

  it("puts an event back and reports the error when saving fails", async () => {
    const { src, fail } = editable()
    const store = createCalendarStore(src, tasks)
    await store.ensureDays("2026-11-30", "2026-12-06")
    const saving = store.updateEvent(meeting, { title: "Renamed" }, "this")
    fail(new Error("Forbidden"))
    await saving
    expect(titlesOn(store, "2026-12-02")).toEqual(["Meeting 10"])
    expect(store.getSnapshot().error).toBe("Forbidden")
  })
})

describe("createCalendarStore snoozed tasks", () => {
  it("re-snoozes a task straight away and saves it", async () => {
    const task = { id: "t", title: "Renew car insurance", day: "2026-12-02", movable: true }
    const snoozeTask = vi.fn(async () => {})
    const taskSource = { listSnoozedTasks: vi.fn(async () => [task]), snoozeTask }
    const store = createCalendarStore(source(), taskSource)
    await store.ensureDays("2026-11-30", "2026-12-06")
    const saving = store.snoozeTask(task, "2026-12-04")
    expect(store.getSnapshot().tasksByDay.get("2026-12-02")).toEqual([])
    expect(
      store
        .getSnapshot()
        .tasksByDay.get("2026-12-04")
        ?.map(t => t.title),
    ).toEqual(["Renew car insurance"])
    await saving
    expect(snoozeTask).toHaveBeenCalledWith(task, "2026-12-04")
  })
})

describe("createCalendarStore offline", () => {
  it("still shows events when free/busy times can't be fetched", async () => {
    const src = source()
    vi.mocked(src.listBusy).mockRejectedValue(new TypeError("Failed to fetch"))
    const store = createCalendarStore(src, tasks)
    await store.ensureDays("2026-11-30", "2026-12-06")
    expect(store.getSnapshot().eventsByDay.get("2026-12-04")).toHaveLength(1)
  })
})

describe("createCalendarStore without tasks", () => {
  it("loads events and says there are no tasks to show", async () => {
    const store = createCalendarStore(source())
    await store.ensureDays("2026-11-30", "2026-12-06")
    expect(store.hasTasks).toBe(false)
    expect(store.getSnapshot().eventsByDay.get("2026-12-04")).toHaveLength(1)
  })
})
