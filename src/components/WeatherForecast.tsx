import { moonPhase } from "@/data/weather/moonPhase"
import type { HourWeather, Weather } from "@/data/weather/types"
import { formatDay, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import {
  IconCloud,
  IconCloudRain,
  IconCloudSnow,
  IconMoonStars,
  IconSun,
  IconX,
} from "@tabler/icons-react"
import { Modal } from "./Modal"

/** Show the visible days' hourly temperatures, conditions and lunar phases. */
export function WeatherForecast(
  /** Component props. */
  { days, weather, onClose }: Props,
) {
  const temperatures = days.flatMap(day =>
    (weather.get(day) ?? []).map(hour => hour.temperature).filter(Number.isFinite),
  )
  const ticks = temperatureTicks(temperatures)
  const y = (temperature: number) =>
    8 + ((ticks[0] - temperature) / (ticks[0] - ticks.at(-1)!)) * (PLOT_HEIGHT - 16)

  return (
    <Modal
      title="Weather forecast"
      onClose={onClose}
      className={cn("max-w-[calc(100%-24px)]", days.length === 1 ? "w-[520px]" : "w-[1100px]")}
    >
      <form method="dialog" className="absolute top-2.5 right-2.5">
        <button
          type="submit"
          aria-label="Close weather forecast"
          className="grid size-10 cursor-pointer place-items-center rounded-lg text-stone-600 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-500"
        >
          <IconX size={18} aria-hidden />
        </button>
      </form>
      <div
        role="region"
        aria-label="Hourly forecast"
        tabIndex={0}
        className="overflow-x-auto overscroll-x-contain rounded-lg border border-stone-200 focus-visible:outline-2 focus-visible:outline-stone-500"
      >
        <div
          className="grid"
          style={{ gridTemplateColumns: `2.5rem repeat(${days.length}, minmax(8rem, 1fr))` }}
        >
          <div className="sticky left-0 z-10 border-r border-stone-200 bg-stone-50 text-right text-xs text-stone-500">
            <div className="flex h-10 items-center justify-end bg-stone-100 pr-2.5">°C</div>
            <div className="relative h-32">
              {ticks.map(tick => (
                <span
                  key={tick}
                  className="absolute right-2.5 -translate-y-1/2 tabular-nums"
                  style={{ top: y(tick) }}
                >
                  {tick}
                </span>
              ))}
            </div>
          </div>
          {days.map((day, index) => (
            <ForecastDay
              key={day}
              day={day}
              hours={weather.get(day)}
              nextHour={weather.get(days[index + 1])?.[0]}
              ticks={ticks}
              y={y}
            />
          ))}
        </div>
      </div>
    </Modal>
  )
}

/** Keep the chart and conditions aligned to the same 24-hour scale. */
function ForecastDay({ day, hours, nextHour, ticks, y }: ForecastDayProps) {
  const path = temperaturePath(hours, nextHour, y)

  return (
    <section
      role="group"
      aria-label={formatDay(day, "long")}
      className="border-r border-stone-200 last:border-r-0"
    >
      <h3 className="flex h-10 items-center justify-center gap-1.5 bg-stone-100 text-xs font-medium">
        <span className="text-stone-600">{formatDay(day, "weekday")}</span>
        {formatDay(day, "dayMonth")}
      </h3>
      <div className="relative grid h-32 place-items-center">
        {ticks.map(tick => (
          <div
            key={tick}
            className="absolute inset-x-0 border-t border-stone-100"
            style={{ top: y(tick) }}
          />
        ))}
        {path ? (
          <svg
            role="img"
            aria-label="Hourly temperature"
            className="absolute inset-0 h-full w-full text-sky-700"
            viewBox={`0 0 24 ${PLOT_HEIGHT}`}
            preserveAspectRatio="none"
          >
            <path
              d={path}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : (
          <span className="relative bg-white px-2 text-xs text-stone-500">No forecast</span>
        )}
      </div>
      <div className="grid h-14 grid-cols-4 border-t border-stone-100">
        {SAMPLE_HOURS.map(hour => (
          <ConditionSample key={hour} hour={hour} weather={hours?.[hour]} />
        ))}
      </div>
      <Moon day={day} />
    </section>
  )
}

/** Show the condition at the center of each six-hour interval. */
function ConditionSample({ hour, weather }: ConditionSampleProps) {
  const time = `${String(hour).padStart(2, "0")}:00`
  const Icon =
    weather?.condition === "clear"
      ? weather.isDay
        ? IconSun
        : IconMoonStars
      : CONDITIONS[weather?.condition ?? "cloudy"].icon
  const condition =
    weather?.condition === "clear" && !weather.isDay
      ? "Clear night"
      : weather && CONDITIONS[weather.condition].name
  const temperature =
    weather && Number.isFinite(weather.temperature) ? ` · ${Math.round(weather.temperature)}°C` : ""
  const label = `${time} · ${condition ?? "No data"}${temperature}`

  return (
    <div
      role="img"
      aria-label={label}
      title={label}
      className="flex flex-col items-center justify-center gap-1 text-[10px] text-stone-500 tabular-nums"
    >
      {weather ? (
        <span className="relative grid size-6 place-items-center text-stone-700">
          {weather.condition === "partly" && (
            <IconSun aria-hidden size={13} className="absolute top-0 right-0 text-amber-600" />
          )}
          <Icon
            aria-hidden
            size={18}
            className={weather.condition === "partly" ? "relative fill-white" : undefined}
          />
        </span>
      ) : (
        <span className="grid size-6 place-items-center" aria-hidden>
          –
        </span>
      )}
      {time}
    </div>
  )
}

/** Draw the lit portion of the daily moon phase, with the phase name. */
function Moon({ day }: MoonProps) {
  const phase = moonPhase(day)
  const waxing = phase <= 4
  const shape = waxing ? phase : 8 - phase
  const terminator = 8 + (2 - shape) * 5

  return (
    <div className="flex h-10 items-center justify-center gap-1.5 border-t border-stone-200 bg-stone-50 text-[11px] text-stone-600">
      <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden>
        <circle cx="8" cy="8" r="6.5" fill={shape === 4 ? "white" : "currentColor"} />
        {shape > 0 && shape < 4 && (
          <path
            d={`M8 1.5 A6.5 6.5 0 0 1 8 14.5 C ${terminator} 14.5 ${terminator} 1.5 8 1.5`}
            transform={waxing ? undefined : "translate(16 0) scale(-1 1)"}
            fill="white"
          />
        )}
        <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" />
      </svg>
      {MOON_PHASES[phase]}
    </div>
  )
}

/** Choose one temperature scale for the entire date range. */
function temperatureTicks(temperatures: number[]) {
  if (!temperatures.length) return []
  const low = Math.min(...temperatures)
  const high = Math.max(...temperatures)
  const step = Math.max(1, Math.ceil((high - low) / 4))
  const bottom = Math.floor(low / step) * step
  const top = Math.max(bottom + step, Math.ceil(high / step) * step)
  return Array.from({ length: (top - bottom) / step + 1 }, (_, index) => top - index * step)
}

/** Join adjacent readings, including across midnight, while leaving gaps for missing hours. */
function temperaturePath(
  hours: HourWeather[] | undefined,
  nextHour: HourWeather | undefined,
  y: (temperature: number) => number,
) {
  if (!hours) return ""
  const samples = [...hours, ...(hours.length === 24 && nextHour ? [nextHour] : [])]
  return samples
    .map((sample, hour) => {
      if (!Number.isFinite(sample?.temperature)) return ""
      const command = Number.isFinite(samples[hour - 1]?.temperature) ? "L" : "M"
      return `${command}${hour} ${y(sample.temperature)}`
    })
    .join(" ")
    .trim()
}

const PLOT_HEIGHT = 128
const SAMPLE_HOURS = [3, 9, 15, 21]
const CONDITIONS = {
  clear: { name: "Clear", icon: IconSun },
  partly: { name: "Partly cloudy", icon: IconCloud },
  cloudy: { name: "Cloudy", icon: IconCloud },
  rain: { name: "Rain", icon: IconCloudRain },
  snow: { name: "Snow", icon: IconCloudSnow },
}
const MOON_PHASES = [
  "New moon",
  "Waxing crescent",
  "First quarter",
  "Waxing gibbous",
  "Full moon",
  "Waning gibbous",
  "Last quarter",
  "Waning crescent",
]

type ForecastDayProps = {
  /** The calendar date. */
  day: DayKey
  /** Available readings for the day, from midnight. */
  hours?: HourWeather[]
  /** Midnight reading for the following visible day. */
  nextHour?: HourWeather
  /** Degrees to label on the shared temperature scale. */
  ticks: number[]
  /** Vertical location of a temperature on the plot. */
  y: (temperature: number) => number
}

type ConditionSampleProps = {
  /** The sample's local hour. */
  hour: number
  /** The reading at that hour, if available. */
  weather?: HourWeather
}

type MoonProps = {
  /** The calendar date. */
  day: DayKey
}

type Props = {
  /** Dates visible on the calendar. */
  days: DayKey[]
  /** Hourly data for those dates. */
  weather: Weather
  /** Close the forecast and return to the calendar. */
  onClose: () => void
}
