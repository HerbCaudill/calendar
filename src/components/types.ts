import type { CalendarData } from "@/data/CalendarData"
import type { CalendarStore } from "@/data/createCalendarStore"
import type { ScrollTarget } from "@/hooks/useEndlessScroll"
import type { Settings } from "@/hooks/useSettings"
import type { DayKey } from "@/lib/dates"

/** What every calendar view receives. */
export type ViewProps = {
  /** The store, so a view can ask for the days it shows. */
  store: CalendarStore
  /** Loaded data. */
  data: CalendarData
  /** Display settings. */
  settings: Settings
  /** The current time. */
  now: Date
  /** Where to scroll: a new object for each request. */
  target: ScrollTarget
  /** Report the day the view is focused on as it scrolls. */
  onFocusChange: (day: DayKey) => void
}
