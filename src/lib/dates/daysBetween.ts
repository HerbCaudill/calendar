import type { DayKey } from "./types"

/** Count whole days from one day to another; negative when `to` comes first. */
export function daysBetween(
  /** The earlier day. */
  from: DayKey,
  /** The later day. */
  to: DayKey,
) {
  return Math.round((utc(to) - utc(from)) / 86_400_000)
}

// UTC avoids the 23- and 25-hour days around daylight-saving changes.
const utc = (day: DayKey) => {
  const [year, month, date] = day.split("-").map(Number)
  return Date.UTC(year, month - 1, date)
}
