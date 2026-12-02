import { fromDayKey } from "./fromDayKey"
import { toDayKey } from "./toDayKey"
import type { DayKey } from "./types"

/** Move a day forward or back by whole calendar days, across daylight-saving changes. */
export function addDays(
  /** The starting day. */
  day: DayKey,
  /** How many days to move; negative moves back. */
  count: number,
): DayKey {
  const date = fromDayKey(day)
  date.setDate(date.getDate() + count)
  return toDayKey(date)
}
