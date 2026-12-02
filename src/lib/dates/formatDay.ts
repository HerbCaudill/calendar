import { fromDayKey } from "./fromDayKey"
import type { DayKey } from "./types"

/** Format a day in one of the calendar's styles, in British English order. */
export function formatDay(
  /** The day. */
  day: DayKey,
  /** `long`: "Wednesday 2 December"; `monthYear`: "December 2026"; `month`: "December"; `shortMonth`: "Dec"; `weekday`: "Wed"; `dayMonth`: "2 Dec". */
  style: "long" | "monthYear" | "month" | "shortMonth" | "weekday" | "dayMonth",
) {
  return formats[style].format(fromDayKey(day))
}

const formats = {
  long: new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }),
  monthYear: new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }),
  month: new Intl.DateTimeFormat("en-GB", { month: "long" }),
  shortMonth: new Intl.DateTimeFormat("en-GB", { month: "short" }),
  weekday: new Intl.DateTimeFormat("en-GB", { weekday: "short" }),
  dayMonth: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }),
}
