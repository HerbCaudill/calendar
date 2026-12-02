import { addDays } from "./addDays"
import { daysBetween } from "./daysBetween"
import { startOfWeek } from "./startOfWeek"
import type { DayKey } from "./types"

/** Get the ISO 8601 week number of a day. */
export function isoWeek(
  /** Any day in the week. */
  day: DayKey,
) {
  // The ISO week belongs to the year that contains its Thursday.
  const thursday = addDays(startOfWeek(day), 3)
  const yearStart = `${thursday.slice(0, 4)}-01-01`
  return Math.floor(daysBetween(yearStart, thursday) / 7) + 1
}
