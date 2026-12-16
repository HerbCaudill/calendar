import type { DayKey } from "@/lib/dates"
import type { CalendarData } from "./CalendarData"
import { displayModeOf } from "./displayModeOf"
import { mergeIntervals } from "./mergeIntervals"
import type { Calendar, CalendarEvent, DisplayMode, Group, Interval, SnoozedTask } from "./types"

/** Work out what a day shows, given each calendar's and group's display mode. */
export function selectDay(
  /** Loaded data. */
  data: CalendarData,
  /** The day to show. */
  day: DayKey,
  /** Display modes, groups and layers. */
  settings: DisplaySettings,
): DayItems {
  const events = (data.eventsByDay.get(day) ?? []).filter(event => !isDeclined(event))
  const busy = data.busyByDay.get(day) ?? {}
  const byId = new Map(data.calendars.map(c => [c.id, c]))

  const shown: ShownEvent[] = []
  const seen = new Set<string>()
  const holidaySources = new Map<string, string>()
  const stripes: Stripe[] = []

  /** Show a calendar's events, or its busy blocks if it shares only free/busy. */
  const showDetailed = (calendar: Calendar, color: string, source: string) => {
    if (calendar.access === "freeBusy") {
      for (const interval of mergeIntervals(busy[calendar.id] ?? []))
        shown.push({
          key: `busy:${calendar.id}:${interval.start.getTime()}`,
          title: calendar.name,
          ...interval,
          allDay: false,
          busy: true,
          color,
          source,
        })
      return
    }
    for (const event of events) {
      if (event.calendarId !== calendar.id || seen.has(event.id)) continue
      // Holiday feeds assign different IDs to the same observance. Keep the first visible copy.
      if (calendar.holidays && event.allDay) {
        const key = `${event.start.getTime()}:${event.end.getTime()}:${event.title}`
        const first = holidaySources.get(key)
        if (first && first !== calendar.id) continue
        holidaySources.set(key, calendar.id)
      }
      seen.add(event.id)
      shown.push({
        key: event.id,
        title: event.title,
        start: event.start,
        end: event.end,
        allDay: event.allDay,
        busy: false,
        outlined: shouldOutline(event),
        color,
        source,
        event,
      })
    }
  }

  /** Get the times a calendar is busy, ignoring all-day events. */
  const busyTimes = (calendar: Calendar): Interval[] =>
    calendar.access === "freeBusy"
      ? (busy[calendar.id] ?? [])
      : events.filter(e => e.calendarId === calendar.id && !e.allDay && !e.transparent)

  // Herb's own calendars first, so an event he shares with someone shows in his color.
  const ordered = [...data.calendars].sort(
    (a, b) => Number(a.kind === "person") - Number(b.kind === "person"),
  )
  for (const calendar of ordered) {
    const mode = displayModeOf(settings.modes, calendar)
    if (mode === "detailed") showDetailed(calendar, calendar.color, calendar.name)
    if (mode === "busy") stripes.push(stripe(calendar, busyTimes(calendar)))
  }

  for (const group of settings.groups) {
    const mode = displayModeOf(settings.modes, group)
    const members = group.calendarIds.flatMap(id => byId.get(id) ?? [])
    if (mode === "detailed")
      for (const member of members) showDetailed(member, group.color, group.name)
    if (mode === "busy") stripes.push(stripe(group, members.flatMap(busyTimes)))
  }

  const byStart = (a: ShownEvent, b: ShownEvent) =>
    a.start.getTime() - b.start.getTime() || a.end.getTime() - b.end.getTime()
  return {
    allDay: shown.filter(e => e.allDay),
    timed: shown.filter(e => !e.allDay).sort(byStart),
    stripes,
    tasks: settings.showTasks ? (data.tasksByDay.get(day) ?? []) : [],
  }
}

/** Whoever owns this copy of the event said no, so it neither shows nor blocks time. */
const isDeclined = (event: CalendarEvent) =>
  event.attendees?.some(attendee => attendee.self && attendee.response === "declined") ?? false

/** An organizer's own reply doesn't count toward the guest list. */
function shouldOutline(
  /** Appointment as read from the calendar. */
  event: CalendarEvent,
) {
  const guests = event.attendees?.filter(attendee => !attendee.organizer)
  if (!guests?.length) return false
  return (
    guests.some(guest => guest.self && guest.response !== "accepted") ||
    guests.every(guest => guest.response === "declined")
  )
}

const stripe = (
  owner: { id: string; name: string; color: string },
  intervals: Interval[],
): Stripe => ({
  id: owner.id,
  name: owner.name,
  color: owner.color,
  intervals: mergeIntervals(intervals),
})

/** Display choices that decide what each day shows. */
export type DisplaySettings = {
  /** Display mode per calendar or group ID; see displayModeOf for the defaults. */
  modes: Record<string, DisplayMode>
  /** User-defined groups. */
  groups: Group[]
  /** Whether the snoozed-tasks layer is on. */
  showTasks: boolean
}

/** What one day shows. */
export type DayItems = {
  /** All-day events. */
  allDay: ShownEvent[]
  /** Timed events and busy blocks, by start time. */
  timed: ShownEvent[]
  /** Merged busy time for calendars and groups in busy mode. */
  stripes: Stripe[]
  /** Snoozed tasks due back that day. */
  tasks: SnoozedTask[]
}

/** An event or busy block as shown, colored by the calendar or group that shows it. */
export type ShownEvent = {
  /** Stable key for rendering and selection. */
  key: string
  /** Event title, or the person's name for a busy block. */
  title: string
  /** Start. */
  start: Date
  /** Exclusive end. */
  end: Date
  /** Whether it covers whole days. */
  allDay: boolean
  /** Whether this is a free/busy block rather than a readable event. */
  busy: boolean
  /** The invitation is unanswered or tentative, or every guest declined. */
  outlined?: boolean
  /** The color of the calendar or group that shows the event. */
  color: string
  /** Name of the calendar or group that shows it. */
  source: string
  /** The underlying event; absent for busy blocks. */
  event?: CalendarEvent
}

/** Merged busy time for one calendar or group. */
export type Stripe = {
  /** Calendar or group ID. */
  id: string
  /** Calendar or group name. */
  name: string
  /** Stripe color. */
  color: string
  /** Busy spans, merged. */
  intervals: Interval[]
}
