import { addDays } from "./addDays"
import { fromDayKey } from "./fromDayKey"
import type { DayKey } from "./types"

/** Get the Monday that starts a day's week. */
export function startOfWeek(
  /** Any day in the week. */
  day: DayKey,
): DayKey {
  const weekday = (fromDayKey(day).getDay() + 6) % 7
  return addDays(day, -weekday)
}
