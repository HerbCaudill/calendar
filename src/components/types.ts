import type { CalendarData } from "@/data/CalendarData"
import type { CalendarStore } from "@/data/createCalendarStore"
import type { Weather } from "@/data/weather/types"
import type { ScrollTarget } from "@/hooks/useEndlessScroll"
import type { Settings } from "@/hooks/useSettings"
import type { DayKey } from "@/lib/dates"

/** What every calendar view receives. */
export type ViewProps = {
  /** Phone date controls and forecast, absent with a desktop sidebar. */
  mobile?: PhoneControls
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

/** Date selection shared across the phone views. */
export type PhoneControls = {
  /** Selected date, even in a multi-day view. */
  focus: DayKey
  /** Open a date in Day. */
  onDay: (day: DayKey) => void
  /** Hourly readings when the layer is enabled. */
  weather: Weather
}
