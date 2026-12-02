import { formatTime } from "./formatTime"

/** Format a time range such as `17:00–18:00`. */
export function formatTimeRange(
  /** Start of the range. */
  start: Date,
  /** End of the range. */
  end: Date,
) {
  return `${formatTime(start)}–${formatTime(end)}`
}
