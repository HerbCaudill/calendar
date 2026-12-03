import { dayExtremes } from "@/data/weather/dayExtremes"
import type { HourWeather } from "@/data/weather/types"
import { conditionFill } from "@/lib/conditionFill"
import { weatherShortcut } from "@/lib/constants"
import { temperatureColor } from "@/lib/temperatureColor"

/** A day's conditions and temperature as two 24-hour strips, with the high and low marked. */
export function WeatherStrip(
  /** Component props. */
  { hours, width, nowHour, focusable, onOpenForecast }: Props,
) {
  const x = (hour: number) => (hour / 24) * width
  const { high, low } = dayExtremes(hours)
  const stops = hours
    .map((h, hour) => `${temperatureColor(h.temperature)} ${((hour + 0.5) / 24) * 100}%`)
    .join(",")
  return (
    // The strips run one pixel left to cover the column border, so days join with no gap.
    <div className="absolute top-0 -left-px h-10" style={{ width: width + 1 }}>
      <button
        type="button"
        aria-label="Open weather forecast"
        aria-haspopup="dialog"
        aria-keyshortcuts={weatherShortcut.toUpperCase()}
        title={`Weather forecast (${weatherShortcut.toUpperCase()})`}
        tabIndex={focusable ? 0 : -1}
        className="absolute inset-0 w-full cursor-pointer hover:bg-stone-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-stone-500"
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          onOpenForecast()
        }}
      >
        <span className="absolute inset-x-0 top-1 h-1.5 overflow-hidden">
          {hours.map((h, hour) => (
            <span
              key={hour}
              title={`${hour}:00 · ${describe(h)}`}
              className="absolute inset-y-0"
              style={{
                left: x(hour),
                width: width / 24 + 0.5,
                background: conditionFill(h.condition, h.isDay),
              }}
            />
          ))}
        </span>
      </button>
      <div
        className="pointer-events-none absolute top-3.5 h-1.5 w-full"
        style={{ background: `linear-gradient(90deg, ${stops})` }}
      />
      <Mark x={x(low.hour + 0.5)} temperature={low.temperature} label="Low" />
      <Mark x={x(high.hour + 0.5)} temperature={high.temperature} label="High" />
      {nowHour !== undefined && (
        <div
          role="img"
          aria-label="Current time on weather strip"
          className="pointer-events-none absolute top-0 h-5 w-0.5 bg-red-500"
          style={{ left: x(nowHour) - 1 }}
        />
      )}
    </div>
  )
}

/** A hairline and small label at the hour of the high or low. */
function Mark({ x, temperature, label }: { x: number; temperature: number; label: string }) {
  return (
    <>
      <div
        className="pointer-events-none absolute top-3.5 h-[9px] w-px bg-stone-500"
        style={{ left: x - 0.5 }}
      />
      <div
        role="img"
        aria-label={`${label} ${Math.round(temperature)}°`}
        className="pointer-events-none absolute top-[23px] w-7 text-center text-[9.5px] leading-3 text-stone-400"
        style={{ left: x - 14 }}
      >
        {Math.round(temperature)}°
      </div>
    </>
  )
}

const describe = (h: HourWeather) => {
  const sky = {
    clear: h.isDay ? "Clear" : "Clear night",
    partly: "Partly cloudy",
    cloudy: "Cloudy",
    rain: "Rain",
    snow: "Snow",
  }[h.condition]
  const wet = h.precipitation > 0 ? `, ${h.precipitation} mm` : ""
  return `${sky}, ${Math.round(h.temperature)}°${wet}`
}

type Props = {
  /** The day's 24 hours. */
  hours: HourWeather[]
  /** The day column's width. */
  width: number
  /** Current hour on today's column. */
  nowHour?: number
  /** Whether this strip is the tab stop for opening the forecast. */
  focusable: boolean
  /** Open the expanded forecast. */
  onOpenForecast: () => void
}
