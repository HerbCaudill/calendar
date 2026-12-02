import { atHour } from "@/lib/dates"
import { describe, expect, it } from "vitest"
import { selectDay } from "../selectDay"
import type { Calendar, CalendarEvent, Group } from "../types"
import type { CalendarData } from "../CalendarData"

const at = (hour: number) => atHour(DAY, hour)

const event = (id: string, calendarId: string, start: number, end: number): CalendarEvent => ({
  id,
  calendarId,
  title: id,
  start: at(start),
  end: at(end),
  allDay: false,
})

const settings = (modes: Record<string, "hidden" | "busy" | "detailed">, showTasks = true) => ({
  modes,
  groups: [team],
  showTasks,
})

const DAY = "2026-12-02"

const calendars: Calendar[] = [
  { id: "herb", name: "Herb", color: "#2563eb", access: "events", kind: "mine" },
  { id: "leslie", name: "Leslie", color: "#999", access: "events", kind: "person" },
  { id: "shane", name: "Shane", color: "#999", access: "freeBusy", kind: "person" },
]
const team: Group = { id: "team", name: "Team", color: "#7c3aed", calendarIds: ["leslie", "shane"] }

const data: CalendarData = {
  calendars,
  eventsByDay: new Map([
    [
      DAY,
      [
        event("standup", "herb", 16, 16.25),
        event("standup", "leslie", 16, 16.25),
        event("review", "herb", 17, 18),
        event("onboarding", "leslie", 15, 16),
      ],
    ],
  ]),
  busyByDay: new Map([[DAY, { shane: [{ start: at(17.5), end: at(18.5) }] }]]),
  tasksByDay: new Map([
    [DAY, [{ id: "t1", title: "Renew car insurance", day: DAY, movable: true }]],
  ]),
}

describe("selectDay", () => {
  it("shows a detailed calendar's events in its color and nothing from a hidden one", () => {
    const shown = selectDay(data, DAY, settings({ herb: "detailed", team: "hidden" }))
    expect(shown.timed.map(e => [e.title, e.color])).toEqual([
      ["standup", "#2563eb"],
      ["review", "#2563eb"],
    ])
    expect(shown.stripes).toEqual([])
  })

  it("turns a calendar in busy mode into a stripe of merged busy time", () => {
    const shown = selectDay(data, DAY, settings({ herb: "busy", team: "hidden" }))
    expect(shown.timed).toEqual([])
    expect(shown.stripes).toEqual([
      {
        id: "herb",
        name: "Herb",
        color: "#2563eb",
        intervals: [
          { start: at(16), end: at(16.25) },
          { start: at(17), end: at(18) },
        ],
      },
    ])
  })

  it("shows a detailed group's events once, and free/busy members as busy blocks", () => {
    const shown = selectDay(data, DAY, settings({ herb: "detailed", team: "detailed" }))
    expect(shown.timed.map(e => [e.title, e.color, e.busy])).toEqual([
      ["onboarding", "#7c3aed", false],
      ["standup", "#2563eb", false],
      ["review", "#2563eb", false],
      ["Shane", "#7c3aed", true],
    ])
  })

  it("merges every member's busy time into one stripe for a group in busy mode", () => {
    const shown = selectDay(data, DAY, settings({ herb: "hidden", team: "busy" }))
    expect(shown.stripes.map(s => [s.name, s.intervals])).toEqual([
      [
        "Team",
        [
          { start: at(15), end: at(16.25) },
          { start: at(17.5), end: at(18.5) },
        ],
      ],
    ])
  })

  it("includes snoozed tasks only when the layer is on", () => {
    expect(selectDay(data, DAY, settings({}, true)).tasks).toHaveLength(1)
    expect(selectDay(data, DAY, settings({}, false)).tasks).toHaveLength(0)
  })
})

describe("selectDay busy times", () => {
  it("leaves out events that don't block time", () => {
    const free = { ...event("lunch", "herb", 13, 14), transparent: true }
    const withFree = {
      ...data,
      eventsByDay: new Map([[DAY, [free, event("review", "herb", 17, 18)]]]),
    }
    const shown = selectDay(withFree, DAY, settings({ herb: "busy", team: "hidden" }))
    expect(shown.stripes[0].intervals).toEqual([{ start: at(17), end: at(18) }])
  })
})

describe("selectDay for people", () => {
  it("leaves other people's calendars out unless they're switched on", () => {
    const shown = selectDay(data, DAY, settings({ herb: "hidden", team: "hidden" }))
    expect(shown.timed).toEqual([])
  })

  it("shows a person's events or busy times on their own, outside any group", () => {
    const detailed = selectDay(
      data,
      DAY,
      settings({ herb: "hidden", team: "hidden", leslie: "detailed" }),
    )
    expect(detailed.timed.map(e => [e.title, e.source])).toEqual([
      ["onboarding", "Leslie"],
      ["standup", "Leslie"],
    ])
    const busy = selectDay(data, DAY, settings({ herb: "hidden", team: "hidden", shane: "busy" }))
    expect(busy.stripes.map(s => s.name)).toEqual(["Shane"])
  })
})
