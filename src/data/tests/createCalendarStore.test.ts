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
