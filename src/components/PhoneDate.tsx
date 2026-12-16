import type { HourWeather } from "@/data/weather/types"
import { formatDay, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { WeatherSummary } from "./WeatherSummary"

/** A tappable day in the week ribbon or a multi-day grid. */
export function PhoneDate(
  /** Component props. */
  { day, selected, today, onDay, hours, wide }: Props,
) {
  return (
    <button
      type="button"
      aria-label={formatDay(day, "long")}
      aria-pressed={selected}
      onClick={() => onDay(day)}
      className="flex min-h-11 w-full min-w-0 flex-col items-center gap-0.5 py-1.5 text-xs text-stone-600"
    >
      {formatDay(day, "weekday").slice(0, wide ? 3 : 1)}
      <span
        className={cn(
          "grid size-[30px] place-items-center rounded-full text-base font-semibold",
          selected ? "bg-stone-900 text-white" : today ? "ring-1 ring-stone-400" : "text-stone-900",
        )}
      >
        {Number(day.slice(8))}
      </span>
      {hours?.length === 24 && <WeatherSummary hours={hours} />}
    </button>
  )
}

type Props = {
  /** Calendar date. */
  day: DayKey
  /** The date to preserve across view changes. */
  selected: boolean
  /** Mark today separately when another date is selected. */
  today: boolean
  /** Open this date in Day. */
  onDay: (day: DayKey) => void
  /** Optional forecast for the date. */
  hours?: HourWeather[]
  /** Space for a three-letter weekday. */
  wide?: boolean
}
