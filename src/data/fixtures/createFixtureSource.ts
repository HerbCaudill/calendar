import { addDays, atHour, daysBetween, fromDayKey, toDayKey, type DayKey } from "@/lib/dates"
import { contactMatches } from "../contactMatches"
import type {
  Attendee,
  CalendarEvent,
  CalendarSource,
  Contact,
  Interval,
  RecurrenceScope,
  TaskSource,
} from "../types"
import { fixtureData } from "./fixtureData"

/** Create a calendar source that serves the mockups' fictional data for any range, and keeps edits in memory. */
export function createFixtureSource(): CalendarSource & TaskSource {
  const created = new Map<string, CalendarEvent>()
  // Per-occurrence changes, keyed by calendar and event; null means deleted.
  const overrides = new Map<string, CalendarEvent | null>()
  const seriesEdits: SeriesEdit[] = []
  const taskDays = new Map(fixtureData.tasks.map(task => [task.id, task.day]))

  /** Generate a day's events with every edit applied. */
  const editedEventsOn = (day: DayKey) =>
    eventsOn(day).flatMap(event => {
      const key = keyOf(event)
      if (overrides.has(key)) return overrides.get(key) ?? []
      const edited = seriesEdits.reduce<CalendarEvent | null>(
        (current, edit) => (current ? applySeriesEdit(current, edit, day) : null),
        event,
      )
      return edited ?? []
    })

  /** Apply a change to one occurrence, or to its series from one day or from the start. */
  const changeSeries = (
    event: CalendarEvent,
    scope: RecurrenceScope,
    edit: Omit<SeriesEdit, "seriesId" | "from">,
  ) => {
    if (!event.recurringEventId || scope === "this") return false
    seriesEdits.push({
      seriesId: event.recurringEventId,
      from: scope === "following" ? toDayKey(event.start) : undefined,
      ...edit,
    })
    return true
  }

  return {
    listCalendars: async () => fixtureData.calendars,
    searchContacts: async query => ({
      contacts: query ? FIXTURE_CONTACTS.filter(contact => contactMatches(contact, query)) : [],
    }),
    listEvents: async range => [
      ...daysIn(range).flatMap(editedEventsOn),
      ...[...created.values()].filter(e => e.start < range.end && e.end > range.start),
    ],
    listBusy: async (calendarIds, range) =>
      Object.fromEntries(
        calendarIds.map(id => [id, daysIn(range).flatMap(day => busyOn(id, day))]),
      ),
    listSnoozedTasks: async (start, end) =>
      fixtureData.tasks
        // Fictional IDs, so these links open the tasks app but not a real task.
        .map(task => ({
          ...task,
          day: taskDays.get(task.id)!,
          url: `https://tasks.herbcaudill.com/task/${task.id}`,
        }))
        .filter(task => task.day >= start && task.day <= end),

    async snoozeTask(task, day) {
      taskDays.set(task.id, day)
    },

    async createEvent(draft) {
      const event = { id: `created-${created.size + 1}`, ...draft }
      created.set(event.id, event)
      return event
    },

    async updateEvent(event, changes, scope) {
      const start = changes.start ?? event.start
      const end = changes.end ?? event.end
      const isSeriesChange = changeSeries(event, scope, {
        shift: start.getTime() - event.start.getTime(),
        duration: end.getTime() - start.getTime(),
        changes,
      })
      if (isSeriesChange) return
      const updated = { ...event, ...changes }
      if (created.has(event.id)) created.set(event.id, updated)
      else overrides.set(keyOf(event), updated)
    },

    async deleteEvent(event, scope) {
      if (changeSeries(event, scope, { deleted: true })) return
      if (!created.delete(event.id)) overrides.set(keyOf(event), null)
    },

    async respond(event, response) {
      const attendees = event.attendees?.map(a => (a.self ? { ...a, response } : a))
      overrides.set(keyOf(event), { ...event, attendees })
    },
  }
}

const keyOf = (event: CalendarEvent) => `${event.calendarId}:${event.id}`

/** Apply a series edit to an occurrence it covers; null when the edit deletes it. */
const applySeriesEdit = (event: CalendarEvent, edit: SeriesEdit, day: DayKey) => {
  if (event.recurringEventId !== edit.seriesId || (edit.from && day < edit.from)) return event
  if (edit.deleted) return null
  const start = new Date(event.start.getTime() + (edit.shift ?? 0))
  const { start: _start, end: _end, ...fields } = edit.changes ?? {}
  return {
    ...event,
    ...fields,
    start,
    end: new Date(start.getTime() + (edit.duration ?? event.end.getTime() - event.start.getTime())),
  }
}

/** List the days from a range's start up to its exclusive end. */
const daysIn = ({ start, end }: Interval) => {
  const first = toDayKey(start)
  return Array.from({ length: daysBetween(first, toDayKey(end)) }, (_, i) => addDays(first, i))
}

/** Monday is 0. */
const weekday = (day: DayKey) => (fromDayKey(day).getDay() + 6) % 7

const timed = (
  id: string,
  calendarId: string,
  day: DayKey,
  [start, end]: Span,
  title: string,
  extra: Partial<CalendarEvent> = {},
): CalendarEvent => ({
  id,
  calendarId,
  title,
  start: atHour(day, start),
  end: atHour(day, end),
  allDay: false,
  ...extra,
})

/** Generate every fixture event on a day, before edits. */
const eventsOn = (day: DayKey): CalendarEvent[] => {
  const events: CalendarEvent[] = []
  const wd = weekday(day)
  const working = wd < 5

  for (const [calendarId, holidays] of Object.entries(fixtureData.holidays))
    for (const [date, title] of holidays)
      if (date === day)
        events.push({
          id: `${calendarId}-${day}`,
          calendarId,
          title,
          start: atHour(day, 0),
          end: atHour(addDays(day, 1), 0),
          allDay: true,
        })

  if (working && !fixtureData.noStandup.has(day)) {
    const standup = {
      conferenceUrl: "https://zoom.us/j/1000000001",
      attendees: toAttendees(["Leslie Sage", "Shane Kunkle", "Brent Keller"]),
      recurringEventId: "standup",
    }
    // The same ID on both calendars, as Google does for invitations.
    events.push(timed(`standup-${day}`, "herb", day, [16, 16.25], "Standup", standup))
    events.push(timed(`standup-${day}`, "leslie", day, [16, 16.25], "Standup", standup))
  }

  for (const [date, start, end, title, calendarId, details = {}] of fixtureData.oneOffs)
    if (date === day)
      events.push(
        timed(`${calendarId}-${day}-${start}`, calendarId, day, [start, end], title, {
          location: details.location,
          description: details.description,
          conferenceUrl: details.zoom ? "https://zoom.us/j/1000000002" : undefined,
          attendees: details.attendees
            ? toAttendees(details.attendees, details.invitedBy)
            : undefined,
        }),
      )

  if (wd === 0 || wd === 2)
    events.push(timed(`onboarding-${day}`, "leslie", day, [14.5, 15.5], "Customer onboarding"))
  if (wd === 1 || wd === 3)
    events.push(timed(`clinic-${day}`, "lynne", day, [9, 13], "Clinic hours"))
  if (wd === 2)
    events.push(timed(`supervision-${day}`, "lynne", day, [18, 19.5], "Supervision group"))
  return events
}

/** Generate busy times for calendars that share only free/busy. */
const busyOn = (calendarId: string, day: DayKey): Interval[] => {
  const wd = weekday(day)
  const working = wd < 5
  const spans: Record<string, Span[]> = {
    shane: working ? [[15, 16.25], ...(wd === 0 || wd === 3 ? [[19, 20] as Span] : [])] : [],
    brent: working ? [[17, 18], ...(wd === 1 || wd === 4 ? [[18, 19.5] as Span] : [])] : [],
    ashe: working ? [[8.5, 15]] : wd === 5 ? [[11, 13]] : [],
  }
  return (spans[calendarId] ?? []).map(([start, end]) => ({
    start: atHour(day, start),
    end: atHour(day, end),
  }))
}

/** Turn guest names into attendees: Herb organizes unless someone invited him; a trailing `?` means maybe. */
const toAttendees = (
  /** Guest names other than Herb. */
  names: string[],
  /** The organizer when Herb is a guest who hasn't replied. */
  invitedBy?: string,
): Attendee[] => [
  invitedBy
    ? { name: "Herb Caudill", response: "needsAction", self: true }
    : { name: "Herb Caudill", response: "accepted", organizer: true, self: true },
  ...names.map(value => {
    const name = value.replace(/\?$/, "")
    return {
      name,
      email: `${name.toLowerCase().replaceAll(" ", ".")}@example.com`,
      response: value.endsWith("?") ? ("tentative" as const) : ("accepted" as const),
      ...(name === invitedBy && { organizer: true }),
    }
  }),
]

/** Contacts outside the fictional calendar's event history. */
const FIXTURE_CONTACTS: Contact[] = [
  { name: "Leslie Adams", email: "leslie.adams@example.com" },
  { name: "Morgan Rivera", email: "morgan.rivera@example.com" },
]

/** Start and end hours. */
type Span = [start: number, end: number]

/** A change to a recurring series, from one day on or for every occurrence. */
type SeriesEdit = {
  /** The series. */
  seriesId: string
  /** First day it applies to; every occurrence when absent. */
  from?: DayKey
  /** How far to move each occurrence, in milliseconds. */
  shift?: number
  /** New length, in milliseconds. */
  duration?: number
  /** Other changed fields. */
  changes?: Partial<CalendarEvent>
  /** Whether the occurrences are deleted. */
  deleted?: boolean
}
