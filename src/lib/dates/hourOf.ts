import { fromDayKey } from "./fromDayKey"
import type { DayKey } from "./types"

/** Get a moment's position in a day in hours, such as 16.5 for 16:30; may fall outside 0–24. */
export function hourOf(
  /** The moment. */
  date: Date,
  /** The day to measure from. */
  day: DayKey,
) {
  const midnight = fromDayKey(day)
  // Wall-clock difference, so 23:00 is hour 23 even on a daylight-saving day.
  const offsetChange = (midnight.getTimezoneOffset() - date.getTimezoneOffset()) * 60_000
  return (date.getTime() - midnight.getTime() + offsetChange) / 3_600_000
}
