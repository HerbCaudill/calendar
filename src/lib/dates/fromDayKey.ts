import type { DayKey } from "./types"

/** Get local midnight at the start of a day. */
export function fromDayKey(
  /** The day to convert. */
  day: DayKey,
) {
  const [year, month, date] = day.split("-").map(Number)
  return new Date(year, month - 1, date)
}
