import { dayExtremes } from "@/data/weather/dayExtremes"
import type { HourWeather } from "@/data/weather/types"
import { cn } from "@/lib/utils"
import { IconCloud, IconCloudRain, IconCloudSnow, IconSun } from "@tabler/icons-react"

/** Highlight precipitation even if it falls outside the warmest hour. */
export function WeatherSummary(
  /** Component props. */
  { hours, showLow }: Props,
) {
  const { high, low } = dayExtremes(hours)
  const condition =
    hours.find(h => h.condition === "snow" || h.condition === "rain")?.condition ??
    hours[high.hour].condition
  const [Icon, color] = conditions[condition]
  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-px text-[11px] leading-4 text-stone-500",
        showLow && "gap-1 text-[13px]",
      )}
    >
      <Icon size={showLow ? 17 : 15} className={color} aria-label={condition} />
      <span className={cn(showLow && "font-medium text-stone-800")}>
        {Math.round(high.temperature)}°
      </span>
      {showLow && <span>{Math.round(low.temperature)}°</span>}
    </span>
  )
}

const conditions = {
  clear: [IconSun, "text-amber-500"],
  partly: [IconCloud, "text-amber-500"],
  cloudy: [IconCloud, "text-stone-500"],
  rain: [IconCloudRain, "text-blue-500"],
  snow: [IconCloudSnow, "text-sky-500"],
} as const

type Props = {
  /** A full day of hourly forecasts. */
  hours: HourWeather[]
  /** Include the low when there's room beside the date. */
  showLow?: boolean
}
