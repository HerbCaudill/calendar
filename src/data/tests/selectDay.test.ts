import { atHour } from "@/lib/dates"
import { describe, expect, it } from "vitest"
import { selectDay } from "../selectDay"
import type { Attendee, Calendar, CalendarEvent, Group } from "../types"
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
  saving: false,
}

describe("selectDay", () => {
  it("shows a matching holiday once using the first visible holiday calendar", () => {
    const spain = { ...calendars[0], id: "es", holidays: true }
    const us = { ...spain, id: "us", color: "#cc0000" }
    const holiday = { ...event("es-1", "es", 0, 24), title: "New Year's Day", allDay: true }
    const events = [
      holiday,
      { ...holiday, id: "us-1", calendarId: "us" },
      { ...holiday, id: "us-2", calendarId: "us", title: "Another holiday" },
      { ...holiday, id: "us-3", calendarId: "us", end: at(48) },
      { ...holiday, id: "personal", calendarId: "herb" },
    ]
    const schedule = {
      ...data,
      calendars: [spain, us, calendars[0]],
      eventsByDay: new Map([[DAY, events]]),
    }
    const both = selectDay(schedule, DAY, settings({}))
    expect(both.allDay.map(e => e.key)).toEqual(["es-1", "us-2", "us-3", "personal"])
    const onlyUs = selectDay(schedule, DAY, settings({ es: "hidden" }))
    expect(onlyUs.allDay[0]).toMatchObject({ key: "us-1", color: us.color })
  })

  it("leaves out meetings Herb declined, including from busy stripes", () => {
    const declined = {
      ...event("declined", "herb", 9, 10),
      attendees: [
        { name: "Herb", self: true, response: "declined" as const },
        { name: "Brent", organizer: true, response: "accepted" as const },
      ],
    }
    const schedule = {
      ...data,
      eventsByDay: new Map([[DAY, [declined, event("review", "herb", 17, 18)]]]),
    }
    const shown = selectDay(schedule, DAY, settings({ team: "hidden" }))
    expect(shown.timed.map(e => e.title)).toEqual(["review"])
    const busy = selectDay(schedule, DAY, settings({ herb: "busy", team: "hidden" }))
    expect(busy.stripes[0].intervals).toEqual([{ start: at(17), end: at(18) }])
  })

  it("outlines unaccepted invitations and meetings where every guest declined", () => {
    const host: Attendee = { name: "Herb", self: true, organizer: true, response: "accepted" }
    const guest: Attendee = { name: "Shane", response: "declined" }
    const invite = (response: Attendee["response"]) => [
      { ...host, organizer: false, response },
      { name: "Brent", organizer: true, response: "accepted" as const },
    ]
    const meetings: Record<string, Attendee[]> = {
      unanswered: invite("needsAction"),
      maybe: invite("tentative"),
      accepted: invite("accepted"),
      alone: [host],
      noGuests: [],
      allDeclined: [host, guest, { name: "Leslie", response: "declined" }],
      stillWaiting: [host, guest, { name: "Leslie", response: "needsAction" }],
      attending: [host, guest, { name: "Leslie", response: "accepted" }],
    }
    const events = Object.entries(meetings).map(([id, attendees]) => ({
      ...event(id, "herb", 15, 16),
      attendees,
    }))
    const shown = selectDay({ ...data, eventsByDay: new Map([[DAY, events]]) }, DAY, settings({}))
    expect(shown.timed.filter(e => e.outlined).map(e => e.title)).toEqual([
      "unanswered",
      "maybe",
      "allDeclined",
    ])
  })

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
