import type { DayKey } from "./types"

/** Get the local calendar day of a moment as `YYYY-MM-DD`. */
export function toDayKey(
  /** The moment to convert. */
  date: Date,
): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const pad = (n: number) => String(n).padStart(2, "0")
