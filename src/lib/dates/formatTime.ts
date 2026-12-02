/** Format a moment as a 24-hour time without a leading zero, such as `9:05` or `17:00`. */
export function formatTime(
  /** The moment to format. */
  date: Date,
) {
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`
}
