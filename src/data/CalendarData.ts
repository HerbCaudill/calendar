import type { DayKey } from "@/lib/dates"
import type { Calendar, CalendarEvent, Interval, SnoozedTask } from "./types"

/** Everything loaded so far, indexed by day for rendering. */
export type CalendarData = {
  /** Every calendar Herb can see. */
  calendars: Calendar[]
  /** Events touching each day, from every calendar with event access. */
  eventsByDay: Map<DayKey, CalendarEvent[]>
  /** Busy times on each day for calendars that share only free/busy, keyed by calendar ID. */
  busyByDay: Map<DayKey, Record<string, Interval[]>>
  /** Tasks snoozed until each day. */
  tasksByDay: Map<DayKey, SnoozedTask[]>
  /** Whether a change is still on its way to the source, so leaving now could lose it. */
  saving: boolean
  /** Why the last load failed, until one succeeds. */
  error?: string
}
