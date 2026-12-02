import type { Condition, HourWeather, Weather } from "./types"

/** Turn an Open-Meteo hourly forecast, requested in local time, into hourly weather by day. */
export function parseOpenMeteo(
  /** The parsed JSON response. */
  response: OpenMeteoResponse,
): Weather {
  const { time, temperature_2m, weather_code, is_day, precipitation } = response.hourly
  const weather: Weather = new Map()
  time.forEach((stamp, i) => {
    const day = stamp.slice(0, 10)
    const hour = Number(stamp.slice(11, 13))
    const hours = weather.get(day) ?? []
    hours[hour] = {
      temperature: temperature_2m[i],
      condition: conditionOf(weather_code[i]),
      isDay: is_day[i] === 1,
      precipitation: precipitation[i] ?? 0,
    } satisfies HourWeather
    weather.set(day, hours)
  })
  return weather
}

/** Group WMO weather codes into the strip's conditions. */
const conditionOf = (code: number): Condition => {
  if (code <= 1) return "clear"
  if (code === 2) return "partly"
  if (code === 3 || code === 45 || code === 48) return "cloudy"
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow"
  return "rain"
}

/** The parts of Open-Meteo's forecast response this app requests. */
export type OpenMeteoResponse = {
  /** Hourly series, all the same length. */
  hourly: {
    /** Local times such as `2026-12-02T14:00`. */
    time: string[]
    /** °C. */
    temperature_2m: number[]
    /** WMO weather codes. */
    weather_code: number[]
    /** 1 by day, 0 by night. */
    is_day: number[]
    /** mm. */
    precipitation: number[]
  }
}
