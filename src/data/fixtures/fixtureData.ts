import type { Calendar, Group, SnoozedTask } from "../types"

/*
 * The mockups' fictional data: the week of 30 November 2026 in Barcelona, with Wednesday
 * 2 December at 10:40 as "now". Recurring meetings and holidays continue in both directions
 * so the views can scroll anywhere.
 */

/** The fictional calendars, groups, events and tasks. */
export const fixtureData: FixtureData = {
  calendars: [
    {
      id: "herb",
      name: "Herb",
      color: "#2563eb",
      access: "events",
      kind: "mine",
      writable: true,
      primary: true,
      defaultReminders: [{ method: "popup", minutes: 10 }],
    },
    {
      id: "personal",
      name: "Personal",
      color: "#16a34a",
      access: "events",
      kind: "mine",
      writable: true,
      defaultReminders: [{ method: "popup", minutes: 1440 }],
    },
    {
      id: "holidays-es",
      name: "Holidays in Spain",
      color: "#d97706",
      access: "events",
      kind: "mine",
    },
    { id: "holidays-us", name: "Holidays in US", color: "#a8a29e", access: "events", kind: "mine" },
    { id: "leslie", name: "Leslie", color: "#7c3aed", access: "events", kind: "person" },
    { id: "shane", name: "Shane", color: "#7c3aed", access: "freeBusy", kind: "person" },
    { id: "brent", name: "Brent", color: "#7c3aed", access: "freeBusy", kind: "person" },
    { id: "lynne", name: "Lynne", color: "#ea580c", access: "events", kind: "person" },
    { id: "ashe", name: "Ashe", color: "#ea580c", access: "freeBusy", kind: "person" },
  ],

  groups: [
    {
      id: "team",
      name: "DevResults team",
      color: "#7c3aed",
      calendarIds: ["leslie", "shane", "brent"],
    },
    { id: "family", name: "Family", color: "#ea580c", calendarIds: ["lynne", "ashe"] },
  ],

  oneOffs: [
    ["2026-11-24", 18, 19, "Client call – Horizon Aid", "herb"],
    ["2026-11-26", 20, 22, "Thanksgiving dinner", "personal"],
    ["2026-11-30", 17, 18, "Product review with Leslie", "herb", { attendees: ["Leslie Sage"] }],
    ["2026-12-01", 13.5, 15, "Lunch with Lynne", "personal", { location: "Can Culleretes" }],
    ["2026-12-01", 18, 19, "Client call – Horizon Aid", "herb", { zoom: true }],
    ["2026-12-02", 12, 13, "Dentist", "personal", { location: "Dr. Puig, Gràcia" }],
    [
      "2026-12-02",
      17,
      18,
      "Calendar design review",
      "herb",
      {
        zoom: true,
        attendees: ["Leslie Sage", "Shane Kunkle", "Brent Keller?"],
        description:
          "Walk through the **week, month and agenda** views. Pick a weather strip treatment.\n\n- Edge strips, header strips or labeled spine?\n- Is the snoozed-task row enough?",
      },
    ],
    ["2026-12-03", 16.5, 18, "Board prep with Shane", "herb", { attendees: ["Shane Kunkle"] }],
    ["2026-12-03", 19.5, 21, "Dinner with Marta and Jordi", "personal", { location: "Bar Mut" }],
    [
      "2026-12-04",
      16.5,
      17,
      "1:1 with Brent",
      "herb",
      { zoom: true, attendees: ["Brent Keller"], invitedBy: "Brent Keller" },
    ],
    ["2026-12-04", 18, 20, "Drive to Tamariu", "personal"],
    ["2026-12-05", 10, 13, "Hike – Camí de Ronda", "personal"],
    ["2026-12-06", 17.5, 19.5, "Drive back to Barcelona", "personal"],
    ["2026-12-09", 17, 18, "Product review with Leslie", "herb"],
    ["2026-12-10", 17, 18, "Team retro", "herb", { zoom: true }],
    ["2026-12-11", 18, 20, "Drive to Tamariu", "personal"],
    ["2026-12-15", 18, 19, "Client call – Horizon Aid", "herb", { zoom: true }],
    ["2026-12-17", 16.5, 18, "Year-end review", "herb"],
    ["2026-12-18", 19, 22, "DevResults holiday dinner", "herb"],
    ["2026-12-24", 20.5, 23, "Christmas Eve dinner", "personal"],
  ],

  holidays: {
    "holidays-es": [
      ["2026-10-12", "Fiesta Nacional de España"],
      ["2026-11-01", "All Saints' Day"],
      ["2026-12-06", "Constitution Day"],
      ["2026-12-08", "Immaculate Conception"],
      ["2026-12-25", "Christmas Day"],
      ["2026-12-26", "Sant Esteve"],
      ["2027-01-01", "New Year's Day"],
      ["2027-01-06", "Epiphany"],
    ],
    "holidays-us": [
      ["2026-11-11", "Veterans Day"],
      ["2026-11-26", "Thanksgiving"],
      ["2026-12-25", "Christmas Day"],
      ["2027-01-01", "New Year's Day"],
      ["2027-01-18", "Martin Luther King Jr. Day"],
    ],
  },

  noStandup: new Set([
    "2026-11-26",
    "2026-11-27",
    "2026-12-24",
    "2026-12-25",
    "2026-12-31",
    "2027-01-01",
  ]),

  tasks: [
    {
      id: "task-1",
      day: "2026-11-30",
      title: "Reply to Leslie about onboarding doc",
      snoozedOn: "2026-11-23",
      movable: true,
    },
    {
      id: "task-2",
      day: "2026-12-02",
      title: "Book Calvin's flight home",
      snoozedOn: "2026-11-18",
      movable: true,
    },
    {
      id: "task-3",
      day: "2026-12-02",
      title: "Renew car insurance",
      snoozedOn: "2026-11-25",
      movable: true,
    },
    {
      id: "task-4",
      day: "2026-12-03",
      title: "Review Q1 budget draft",
      snoozedOn: "2026-11-27",
      movable: true,
    },
    {
      id: "task-5",
      day: "2026-12-04",
      title: "Call plumber about Tamariu boiler",
      snoozedOn: "2026-11-29",
      movable: true,
    },
  ],
}

/** The shape of the fixtures. */
type FixtureData = {
  /** Every calendar. */
  calendars: Calendar[]
  /** Default groups. */
  groups: Group[]
  /** One-off events. */
  oneOffs: OneOff[]
  /** Public holidays by calendar ID. */
  holidays: Record<string, [day: string, title: string][]>
  /** Weekdays with no standup. */
  noStandup: Set<string>
  /** Snoozed tasks for the fictional week. */
  tasks: SnoozedTask[]
}

/** A one-off fixture event. */
type OneOff = [
  day: string,
  start: number,
  end: number,
  title: string,
  calendarId: string,
  details?: {
    location?: string
    zoom?: boolean
    attendees?: string[]
    description?: string
    /** The organizer, when Herb is a guest who hasn't replied. */
    invitedBy?: string
  },
]
