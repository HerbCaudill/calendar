import { dayExtremes } from "@/data/weather/dayExtremes"
import type { HourWeather } from "@/data/weather/types"
import { conditionFill } from "@/lib/conditionFill"
import { temperatureColor } from "@/lib/temperatureColor"

/** Line up the hourly conditions and temperatures with the day's events. */
export function WeatherSpine(
  /** Component props. */
  { hours }: Props,
) {
  const { high, low } = dayExtremes(hours)
  const gradient = hours
    .map(({ temperature }, h) => `${temperatureColor(temperature)} ${((h + 0.5) / 24) * 100}%`)
    .join(",")
  return (
    <div
      role="img"
      aria-label={`Hourly weather, high ${Math.round(high.temperature)}°, low ${Math.round(low.temperature)}°`}
      className="pointer-events-none absolute inset-y-0 left-1 flex gap-0.5"
    >
      <div className="flex w-1.5 flex-col">
        {hours.map((hour, i) => (
          <div
            key={i}
            className="flex-1"
            style={{ background: conditionFill(hour.condition, hour.isDay) }}
          />
        ))}
      </div>
      <div
        className="relative w-[18px]"
        style={{ background: `linear-gradient(180deg,${gradient})` }}
      >
        {(high.hour === low.hour ? [high] : [low, high]).map(mark => (
          <span
            key={mark.hour}
            className="absolute w-full rounded-sm bg-white/80 text-center text-[10px] leading-4 font-semibold"
            style={{ top: `${(mark.hour / 24) * 100}%` }}
          >
            {Math.round(mark.temperature)}°
          </span>
        ))}
      </div>
    </div>
  )
}

type Props = {
  /** The 24 local hours, starting at midnight. */
  hours: HourWeather[]
}
