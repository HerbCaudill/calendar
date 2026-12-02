import { fromDayKey } from "./fromDayKey"
import type { DayKey } from "./types"

/** Get the moment a number of hours after a day's local midnight, such as 16.5 for 16:30. */
export function atHour(
  /** The day. */
  day: DayKey,
  /** Hours after midnight, with fractions for minutes. */
  hour: number,
) {
  const date = fromDayKey(day)
  date.setHours(Math.floor(hour), Math.round((hour % 1) * 60))
  return date
}
