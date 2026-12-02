import { addDays, toDayKey } from "@/lib/dates"
import { localTimeZone } from "@/lib/dates/localTimeZone"
import { zonedDateTime } from "@/lib/dates/zonedDateTime"
import { RRuleTemporal } from "rrule-temporal"
import { Temporal } from "temporal-polyfill"
import type { CalendarEvent } from "./types"

/** Operations on a Calendar series and its RFC 5545 recurrence lines. */
export const recurrence = { rule, before, continuing, utcDate }

/** Build the recurrence using the master's own wall clock. */
function rule(
  /** Recurring master. */
  series: CalendarEvent,
) {
  const zone = series.allDay ? localTimeZone() : (series.startTimeZone ?? localTimeZone())
  return new RRuleTemporal({
    dtstart: zonedDateTime(series.start, zone),
    rruleString: series.recurrence!.join("\n"),
    allDay: series.allDay,
    includeDtstart: true,
    temporal: Temporal,
  })
}

/** Stop the original recurrence just before the occurrence being changed or deleted. */
function before(
  /** The series to shorten. */
  series: CalendarEvent,
  /** The occurrence's original, unedited start. */
  splitAt: Date,
) {
  const until = series.allDay
    ? addDays(toDayKey(splitAt), -1).replaceAll("-", "")
    : utcDate(new Date(splitAt.getTime() - 1000))
  return (
    series.recurrence?.map(line => {
      if (line.startsWith("RRULE:"))
        return line.replace(/;(?:UNTIL|COUNT)=[^;]+/g, "") + `;UNTIL=${until}`
      return line
    }) ?? []
  )
}

/** Keep the original bounds when continuing a series with its existing rule. */
function continuing(
  /** The original series. */
  series: CalendarEvent,
  /** The occurrence's original, unedited start. */
  splitAt: Date,
) {
  const lines = series.recurrence ?? []
  if (!lines.some(line => /;COUNT=\d+/.test(line))) return lines
  const past = rule(series).between(series.start, new Date(splitAt.getTime() - 1), true).length
  return lines.map(line =>
    line.replace(
      /;COUNT=(\d+)/g,
      (_, count: string) => `;COUNT=${Math.max(1, Number(count) - past)}`,
    ),
  )
}

/** Format an instant as a UTC date-time for an RRULE. */
function utcDate(
  /** Moment to represent. */
  date: Date,
) {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, "")
}
