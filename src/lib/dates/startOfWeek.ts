import { addDays } from "./addDays"
import { fromDayKey } from "./fromDayKey"
import type { DayKey } from "./types"

/** Get the first day of a week, starting on Monday by default. */
export function startOfWeek(
  /** Any day in the week. */
  day: DayKey,
  /** The week's first weekday: Sunday (0) or Monday (1). */
  firstWeekday: 0 | 1 = 1,
): DayKey {
  const offset = (fromDayKey(day).getDay() - firstWeekday + 7) % 7
  return addDays(day, -offset)
}
