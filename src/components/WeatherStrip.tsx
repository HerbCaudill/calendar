import { dayExtremes } from "@/data/weather/dayExtremes"
import { moonPhase } from "@/data/weather/moonPhase"
import type { HourWeather } from "@/data/weather/types"
import { conditionFill } from "@/lib/conditionFill"
import { weatherShortcut } from "@/lib/constants"
import type { DayKey } from "@/lib/dates"
import { temperatureColor } from "@/lib/temperatureColor"
import { cn } from "@/lib/utils"
import {
  IconCloud,
  IconCloudRain,
  IconCloudSnow,
  IconMoonStars,
  IconSun,
} from "@tabler/icons-react"

/** A day's hourly conditions and temperatures, with more detail when expanded. */
export function WeatherStrip(
  /** Component props. */
  {
    day,
    hours,
    width,
    nowHour,
    expanded,
    location,
    temperatureRange,
    focusable,
    compact,
    onToggle,
  }: Props,
) {
  // Cover the column's left border so the bands meet at midnight.
  const stripClassName = cn(
    "group/weather relative -left-px w-[calc(100%+1px)] motion-safe:transition-[height]",
    expanded ? "h-21" : compact ? "h-6" : "h-9",
  )
  const moonRow = (
    <span
      className={cn(
        "absolute inset-x-0 top-0.5 flex items-center justify-center overflow-hidden motion-safe:transition-[height]",
        expanded ? "h-3" : "h-0",
      )}
    >
      {expanded && <Moon day={day} />}
      {expanded && location && (
        <span
          title={location}
          className="absolute start-1 end-[calc(50%+8px)] truncate text-left text-[10px] leading-none font-medium text-stone-600"
        >
          {location}
        </span>
      )}
    </span>
  )
  if (hours?.length !== 24) return <div className={stripClassName}>{moonRow}</div>

  const { high, low } = dayExtremes(hours)
  const temperatureGradient = expanded
    ? undefined
    : `linear-gradient(90deg, ${hours
        .map((h, hour) => `${temperatureColor(h.temperature)} ${hourPosition(hour + 0.5)}`)
        .join(",")})`
  const sampleHours = width >= 120 ? [3, 9, 15, 21] : width >= 64 ? [6, 18] : []

  return (
    <div className={stripClassName}>
      <button
        type="button"
        aria-label="Weather forecast"
        aria-expanded={expanded}
        aria-keyshortcuts={compact ? undefined : weatherShortcut.toUpperCase()}
        title={compact ? undefined : `Weather forecast (${weatherShortcut.toUpperCase()})`}
        tabIndex={focusable ? 0 : -1}
        className="absolute inset-0 w-full cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-stone-500"
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          onToggle()
        }}
      >
        {moonRow}
        <span
          className={cn(
            "absolute inset-x-0 overflow-hidden motion-safe:transition-[top,height]",
            expanded ? "top-3.75 h-6.5" : "top-0.75 h-2",
          )}
        >
          {hours.map((h, hour) => (
            <span
              key={hour}
              title={describeWeather(h, hour)}
              className="absolute inset-y-px w-[calc(100%/24+0.5px)] group-hover/weather:inset-y-0"
              style={{ left: hourPosition(hour), background: conditionFill(h.condition, h.isDay) }}
            />
          ))}
          {expanded &&
            sampleHours.map(hour => (
              <ConditionSample key={hour} hour={hour} weather={hours[hour]} />
            ))}
        </span>
      </button>

      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 motion-safe:transition-[top,height]",
          expanded ? "top-11 h-6" : "top-3.5 h-1.5",
        )}
      >
        {temperatureGradient && (
          <div
            className="absolute inset-0 group-hover/weather:scale-y-[1.3333]"
            style={{ background: temperatureGradient }}
          />
        )}
        {expanded && temperatureRange && (
          <TemperatureChart hours={hours} range={temperatureRange} />
        )}
        {(!compact || expanded) && (
          <>
            <Mark {...low} label="Low" expanded={expanded} />
            <Mark {...high} label="High" expanded={expanded} />
          </>
        )}
      </div>
      {nowHour !== undefined && (
        <div
          role="img"
          aria-label="Current time on weather strip"
          className={cn(
            "pointer-events-none absolute w-0.5 -translate-x-1/2 bg-red-500 motion-safe:transition-[top,height]",
            expanded ? "top-3.5 h-13.5" : "top-0 h-5",
          )}
          style={{ left: hourPosition(nowHour) }}
        />
      )}
    </div>
  )
}

/** Label the hour of a daily extreme, with a tick in the compact strip. */
function Mark({ hour, temperature, label, expanded }: MarkProps) {
  const left = hourPosition(hour + 0.5)
  return (
    <>
      {!expanded && (
        <div
          className="absolute top-0 h-[calc(100%+3px)] w-px -translate-x-1/2 bg-stone-500"
          style={{ left }}
        />
      )}
      <div
        role="img"
        aria-label={`${label} ${Math.round(temperature)}°`}
        className="absolute top-[calc(100%+3px)] w-7 -translate-x-1/2 text-center text-[9.5px] leading-3 text-stone-400"
        style={{ left }}
      >
        {Math.round(temperature)}°
      </div>
    </>
  )
}

/** Place a condition symbol at the hour of its reading. */
function ConditionSample({ hour, weather }: ConditionSampleProps) {
  if (!weather) return null
  const { condition, isDay } = weather
  const dryNight = !isDay && condition !== "rain" && condition !== "snow"
  const Icon = dryNight ? IconMoonStars : CONDITIONS[condition].icon
  const label = describeWeather(weather, hour)
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="absolute top-1/2 grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center text-white drop-shadow-[0_0_1px_#000a]"
      style={{ left: hourPosition(hour) }}
    >
      {isDay && condition === "partly" && (
        <IconSun aria-hidden size={10} className="absolute top-0 right-0" />
      )}
      <Icon aria-hidden size={15} />
    </span>
  )
}

/** Draw the day's lunar phase. */
function Moon({ day }: MoonProps) {
  const phase = moonPhase(day)
  const name = MOON_PHASES[phase]
  const waxing = phase <= 4
  const shape = waxing ? phase : 8 - phase
  const terminator = 8 + (2 - shape) * 5

  return (
    <svg
      role="img"
      aria-label={name}
      viewBox="0 0 16 16"
      className="size-3 max-w-full text-stone-700"
    >
      <title>{name}</title>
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
  )
}

/** Draw one bar per hour on the visible week's temperature scale. */
function TemperatureChart({ hours, range: { low, high } }: TemperatureChartProps) {
  const center = (high + low) / 2
  const span = Math.max(2, high - low)

  return (
    <svg
      role="img"
      aria-label="Hourly temperature"
      className="absolute inset-0 size-full"
      viewBox="0 0 24 24"
      preserveAspectRatio="none"
    >
      {hours.map(({ temperature }, hour) => {
        if (!Number.isFinite(temperature)) return null
        const fraction = Math.max(-0.5, Math.min(0.5, (temperature - center) / span))
        // Give the coldest hour a visible bar, even when it defines the lower bound.
        const height = 15 + fraction * 18
        return (
          <rect
            key={hour}
            x={hour + 0.08}
            y={24 - height}
            width={0.84}
            height={height}
            fill={temperatureColor(temperature)}
            className="origin-center [transform-box:fill-box] group-hover/weather:scale-x-110"
          />
        )
      })}
    </svg>
  )
}

/** Convert a local hour to a position from the left edge of the day's bands. */
const hourPosition = (hour: number) => `${(hour / 24) * 100}%`

/** Describe the conditions and temperature at the local hour. */
const describeWeather = (
  /** Hourly conditions. */
  { condition, isDay, temperature, precipitation }: HourWeather,
  /** Local hour. */
  hour: number,
) => {
  const time = `${String(hour).padStart(2, "0")}:00`
  const sky = condition === "clear" && !isDay ? "Clear night" : CONDITIONS[condition].name
  const degrees = Number.isFinite(temperature) ? ` · ${Math.round(temperature)}°C` : ""
  const wet = precipitation > 0 ? ` · ${precipitation} mm` : ""
  return `${time} · ${sky}${degrees}${wet}`
}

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

type TemperatureRange = {
  /** Lowest temperature across the visible dates. */
  low: number
  /** Highest temperature across the visible dates. */
  high: number
}

type TemperatureChartProps = {
  /** Hourly readings for the day being drawn. */
  hours: HourWeather[]
  /** Temperature range shared by the visible dates. */
  range: TemperatureRange
}

type MarkProps = {
  /** Hour of the extreme. */
  hour: number
  /** Degrees Celsius. */
  temperature: number
  /** Name of the extreme. */
  label: string
  /** Whether the detailed chart is shown. */
  expanded: boolean
}

type ConditionSampleProps = {
  /** The sample's local hour. */
  hour: number
  /** Conditions at the sample hour. */
  weather?: HourWeather
}

type MoonProps = {
  /** The calendar date. */
  day: DayKey
}

type Props = {
  /** The calendar date. */
  day: DayKey
  /** The day's 24 hours, when available. */
  hours?: HourWeather[]
  /** The day column's width. */
  width: number
  /** Current hour on today's column. */
  nowHour?: number
  /** Whether to draw the detailed forecast. */
  expanded: boolean
  /** Omit labels already shown beside an agenda heading. */
  compact?: boolean
  /** Forecast location, shown beside the first visible moon phase. */
  location?: string
  /** Chart scale shared by the visible dates. */
  temperatureRange?: TemperatureRange
  /** Whether this strip is the tab stop for toggling the forecast. */
  focusable: boolean
  /** Expand or collapse the weather bands. */
  onToggle: () => void
}
