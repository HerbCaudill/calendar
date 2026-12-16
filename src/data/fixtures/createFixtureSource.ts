import { addDays, atHour, daysBetween, fromDayKey, toDayKey, type DayKey } from "@/lib/dates"
import { localTimeZone } from "@/lib/dates/localTimeZone"
import { contactMatches } from "../contactMatches"
import { recurrence } from "../recurrence"
import { retimeSeries } from "../retimeSeries"
import type {
  Attendee,
  CalendarEvent,
  CalendarSource,
  Contact,
  Interval,
  TaskSource,
} from "../types"
import { withReply } from "../withReply"
import { fixtureData } from "./fixtureData"

/** Create a calendar source that serves the mockups' fictional data for any range, and keeps edits in memory. */
export function createFixtureSource(): CalendarSource & TaskSource {
  const events = new Map(standupSeries().map(series => [keyOf(series), series]))
  const overrides = new Map<string, CalendarEvent | null>()
  const cutoff = new Map<string, Date>()
  const taskDays = new Map(fixtureData.tasks.map(task => [task.id, task.day]))
  let nextId = 0

  const addEvent = (draft: Omit<CalendarEvent, "id">) => {
    const event = { ...draft, id: `created-${++nextId}` }
    events.set(keyOf(event), event)
    return event
  }

  return {
    async listCalendars() {
      const colors = readCalendarColors()
      return fixtureData.calendars.map(calendar => ({
        ...calendar,
        holidays: Object.hasOwn(fixtureData.holidays, calendar.id),
        color: colors[calendar.id] ?? calendar.color,
      }))
    },

    async setCalendarColor(id, color) {
      const colors = { ...readCalendarColors(), [id]: color }
      localStorage.setItem(COLORS_KEY, JSON.stringify(colors))
      return color
    },
    searchContacts: async query => ({
      contacts: query ? FIXTURE_CONTACTS.filter(contact => contactMatches(contact, query)) : [],
    }),
    listEvents: async range =>
      [
        ...daysIn(range).flatMap(eventsOn),
        ...[...events.values()].flatMap(event =>
          occurrences(event, range, cutoff.get(keyOf(event))),
        ),
      ]
        .filter(event => !overrides.has(keyOf(event)))
        .concat([...overrides.values()].filter((event): event is CalendarEvent => event !== null))
        .filter(event => event.start < range.end && event.end > range.start),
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
      return addEvent(draft)
    },

    async updateEvent(event, changes, scope) {
      const recurringId = event.recurringEventId
      const updated = { ...event, ...changes }
      const seriesKey = recurringId && keyOf({ ...event, id: recurringId })
      const series = seriesKey ? events.get(seriesKey) : undefined
      if (series && seriesKey && scope !== "this") {
        const splitAt = event.originalStart ?? event.start
        if (scope === "all" || splitAt <= series.start) {
          const times =
            changes.start ||
            changes.end ||
            changes.startTimeZone ||
            changes.endTimeZone ||
            changes.allDay !== undefined
              ? retimeSeries(series, event, changes)
              : {}
          events.set(seriesKey, { ...series, ...changes, ...times })
        } else {
          cutoff.set(seriesKey, splitAt)
          addEvent({
            ...updated,
            ...(!Object.hasOwn(changes, "conferenceUrl") && {
              conferenceUrl: series.conferenceUrl,
            }),
            recurrence: changes.recurrence ?? recurrence.continuing(series, splitAt),
            recurringEventId: undefined,
            originalStart: undefined,
          })
        }
        // Scope edits replace the selected occurrence even if it had previously been customized.
        overrides.delete(keyOf(event))
        return
      }
      if (events.has(keyOf(event))) events.set(keyOf(event), updated)
      else if (!recurringId && updated.recurrence?.length) {
        overrides.set(keyOf(event), null)
        addEvent(updated)
      } else overrides.set(keyOf(event), updated)
    },

    async deleteEvent(event, scope) {
      const seriesKey = event.recurringEventId && keyOf({ ...event, id: event.recurringEventId })
      if (seriesKey && scope !== "this") {
        const splitAt = event.originalStart ?? event.start
        if (scope === "following") cutoff.set(seriesKey, splitAt)
        else events.delete(seriesKey)
        for (const [key, override] of overrides)
          if (
            override?.calendarId === event.calendarId &&
            override.recurringEventId === event.recurringEventId &&
            (scope === "all" || (override.originalStart ?? override.start) >= splitAt)
          )
            overrides.delete(key)
      } else if (!events.delete(keyOf(event))) overrides.set(keyOf(event), null)
    },

    async respond(event, response) {
      const attendees = withReply(event.attendees, response)
      if (events.has(keyOf(event))) events.set(keyOf(event), { ...event, attendees })
      else overrides.set(keyOf(event), { ...event, attendees })
    },
  }
}

/** Cache by both calendar and event because invitations share the event ID. */
const keyOf = (event: CalendarEvent) => `${event.calendarId}:${event.id}`

/** Load the saved colors for the demo calendars. */
function readCalendarColors(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(COLORS_KEY) ?? "{}") ?? {}
  } catch {
    return {}
  }
}

/** Expand edited fixture masters only over the requested range. */
const occurrences = (event: CalendarEvent, range: Interval, cutoff?: Date): CalendarEvent[] => {
  if (!event.recurrence?.length) return [event]
  const duration = event.end.getTime() - event.start.getTime()
  const dayCount = event.allDay ? daysBetween(toDayKey(event.start), toDayKey(event.end)) : 0
  const earliest = new Date(range.start.getTime() - duration - (event.allDay ? 3_600_000 : 0))
  const latest = cutoff && cutoff < range.end ? cutoff : range.end
  if (latest <= earliest) return []
  return recurrence
    .rule(event)
    .between(earliest, latest, true)
    .flatMap(occurrence => {
      const start = new Date(occurrence.epochMilliseconds)
      if (start >= latest) return []
      const day = toDayKey(start)
      if (event.id === "standup" && fixtureData.noStandup.has(day)) return []
      return [
        {
          ...event,
          id: `${event.id}-${start.getTime()}`,
          start,
          end: event.allDay
            ? fromDayKey(addDays(day, dayCount))
            : new Date(start.getTime() + duration),
          originalStart: start,
          seriesStart: event.start,
          recurringEventId: event.id,
        },
      ]
    })
}

/** The same recurring invitation appears on both calendars. */
const standupSeries = () => {
  const zone = localTimeZone()
  const fields: Partial<CalendarEvent> = {
    conferenceUrl: "https://zoom.us/j/1000000001",
    attendees: toAttendees(["Leslie Sage", "Shane Kunkle", "Brent Keller"]),
    recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"],
    startTimeZone: zone,
    endTimeZone: zone,
  }
  return ["herb", "leslie"].map(calendar =>
    timed("standup", calendar, "2000-01-03", [16, 16.25], "Standup", fields),
  )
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

/** Keep demo color preferences separate from the signed-in calendar list. */
const COLORS_KEY = "calendar:fixture-colors"

/** Contacts outside the fictional calendar's event history. */
const FIXTURE_CONTACTS: Contact[] = [
  { name: "Leslie Adams", email: "leslie.adams@example.com" },
  { name: "Morgan Rivera", email: "morgan.rivera@example.com" },
]

/** Start and end hours. */
type Span = [start: number, end: number]
