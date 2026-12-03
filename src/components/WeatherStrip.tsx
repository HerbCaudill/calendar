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

/** A day's hourly conditions and temperatures, with details drawn over the expanded bands. */
export function WeatherStrip(
  /** Component props. */
  { day, hours, nextHour, width, nowHour, expanded, temperatureRange, focusable, onToggle }: Props,
) {
  // Cover the column's left border so the bands meet at midnight.
  const stripClassName = cn(
    "relative -left-px w-[calc(100%+1px)] motion-safe:transition-[height]",
    expanded ? "h-24" : "h-9",
  )
  const moonRow = (
    <span
      className={cn(
        "absolute inset-x-0 top-0 flex items-center justify-center overflow-hidden motion-safe:transition-[height]",
        expanded ? "h-6" : "h-0",
      )}
    >
      {expanded && <Moon day={day} />}
    </span>
  )
  if (hours?.length !== 24) return <div className={stripClassName}>{moonRow}</div>

  const { high, low } = dayExtremes(hours)
  const stops = hours
    .map((h, hour) => `${temperatureColor(h.temperature)} ${hourPosition(hour + 0.5)}`)
    .join(",")
  const path =
    expanded && temperatureRange ? temperaturePath(hours, nextHour, temperatureRange) : ""
  const sampleHours = width >= 120 ? [3, 9, 15, 21] : width >= 64 ? [6, 18] : []

  return (
    <div className={stripClassName}>
      <button
        type="button"
        aria-label="Weather forecast"
        aria-expanded={expanded}
        aria-keyshortcuts={weatherShortcut.toUpperCase()}
        title={`Weather forecast (${weatherShortcut.toUpperCase()})`}
        tabIndex={focusable ? 0 : -1}
        className="absolute inset-0 w-full cursor-pointer hover:bg-stone-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-stone-500"
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          onToggle()
        }}
      >
        {moonRow}
        <span
          className={cn(
            "absolute inset-x-0 overflow-hidden motion-safe:transition-[top,height]",
            expanded ? "top-7 h-6" : "top-1 h-1.5",
          )}
        >
          {hours.map((h, hour) => (
            <span
              key={hour}
              title={describeWeather(h, hour)}
              className="absolute inset-y-0 w-[calc(100%/24+0.5px)]"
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
          expanded ? "top-14 h-6" : "top-3.5 h-1.5",
        )}
        style={{ background: `linear-gradient(90deg, ${stops})` }}
      >
        {path && (
          <svg
            role="img"
            aria-label="Hourly temperature"
            className="absolute inset-0 size-full text-sky-950"
            viewBox="0 0 24 24"
            preserveAspectRatio="none"
          >
            <path
              d={path}
              fill="none"
              stroke="white"
              strokeWidth={3}
              strokeOpacity={0.75}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={path}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        <Mark {...low} label="Low" expanded={expanded} />
        <Mark {...high} label="High" expanded={expanded} />
      </div>
      {nowHour !== undefined && (
        <div
          role="img"
          aria-label="Current time on weather strip"
          className={cn(
            "pointer-events-none absolute w-0.5 -translate-x-1/2 bg-red-500 motion-safe:transition-[top,height]",
            expanded ? "top-6 h-14" : "top-0 h-5",
          )}
          style={{ left: hourPosition(nowHour) }}
        />
      )}
    </div>
  )
}

/** A hairline and small label at the hour of the high or low. */
function Mark({ hour, temperature, label, expanded }: MarkProps) {
  const left = hourPosition(hour + (expanded ? 0 : 0.5))
  return (
    <>
      <div
        className={cn(
          "absolute w-px -translate-x-1/2 bg-stone-500",
          expanded ? "top-full h-[3px]" : "top-0 h-[calc(100%+3px)]",
        )}
        style={{ left }}
      />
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
  const Icon = condition === "clear" && !isDay ? IconMoonStars : CONDITIONS[condition].icon
  const label = describeWeather(weather, hour)
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="absolute top-1/2 grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center text-stone-900 drop-shadow-[0_0_2px_white]"
      style={{ left: hourPosition(hour) }}
    >
      {condition === "partly" && (
        <IconSun aria-hidden size={11} className="absolute top-0 right-0 text-amber-900" />
      )}
      <Icon
        aria-hidden
        size={15}
        className={condition === "partly" ? "relative fill-white" : undefined}
      />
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
      className="size-4 max-w-full text-stone-700"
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

/** Join adjacent temperatures across midnight and leave gaps for missing readings. */
function temperaturePath(
  /** This day's hourly readings. */
  hours: HourWeather[],
  /** The following day's midnight reading. */
  nextHour: HourWeather | undefined,
  /** The shared range across the visible dates. */
  { low, high }: TemperatureRange,
) {
  const center = (high + low) / 2
  const span = Math.max(2, high - low)
  const samples = [...hours, nextHour]
  return samples
    .map((sample, hour) => {
      if (!sample || !Number.isFinite(sample.temperature)) return ""
      const command = Number.isFinite(samples[hour - 1]?.temperature) ? "L" : "M"
      return `${command}${hour} ${12 - ((sample.temperature - center) / span) * 18}`
    })
    .join(" ")
    .trim()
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

type MarkProps = {
  /** Hour of the extreme. */
  hour: number
  /** Degrees Celsius. */
  temperature: number
  /** Name of the extreme. */
  label: string
  /** Align the mark to the chart when expanded. */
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
  /** The following day's midnight reading. */
  nextHour?: HourWeather
  /** The day column's width. */
  width: number
  /** Current hour on today's column. */
  nowHour?: number
  /** Whether to draw the detailed forecast. */
  expanded: boolean
  /** Chart scale shared by the visible dates. */
  temperatureRange?: TemperatureRange
  /** Whether this strip is the tab stop for toggling the forecast. */
  focusable: boolean
  /** Expand or collapse the weather bands. */
  onToggle: () => void
}
