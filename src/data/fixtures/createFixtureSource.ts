import { addDays, atHour, daysBetween, fromDayKey, toDayKey, type DayKey } from "@/lib/dates"
import type { Attendee, CalendarEvent, CalendarSource, Interval, TaskSource } from "../types"
import { fixtureData } from "./fixtureData"

/** Create a calendar source that serves the mockups' fictional data for any range. */
export function createFixtureSource(): CalendarSource & TaskSource {
  return {
    listCalendars: async () => fixtureData.calendars,
    listEvents: async range => daysIn(range).flatMap(eventsOn),
    listBusy: async (calendarIds, range) =>
      Object.fromEntries(
        calendarIds.map(id => [id, daysIn(range).flatMap(day => busyOn(id, day))]),
      ),
    listSnoozedTasks: async (start, end) =>
      fixtureData.tasks.filter(task => task.day >= start && task.day <= end),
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

/** Generate every fixture event on a day. */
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
          attendees: details.attendees ? toAttendees(details.attendees) : undefined,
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

/** Turn guest names into attendees; a trailing `?` means a tentative reply. */
const toAttendees = (
  /** Guest names other than Herb, who organizes. */
  names: string[],
): Attendee[] => [
  { name: "Herb Caudill", response: "accepted", organizer: true },
  ...names.map(name =>
    name.endsWith("?")
      ? { name: name.slice(0, -1), response: "tentative" as const }
      : { name, response: "accepted" as const },
  ),
]

/** Start and end hours. */
type Span = [start: number, end: number]
