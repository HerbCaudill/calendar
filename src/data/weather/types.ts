import type { DayKey } from "@/lib/dates"

/** Broad sky conditions, as the weather strip shows them. */
export type Condition = "clear" | "partly" | "cloudy" | "rain" | "snow"

/** One hour's weather. */
export type HourWeather = {
  /** Temperature in °C. */
  temperature: number
  /** Sky conditions. */
  condition: Condition
  /** Whether the sun is up. */
  isDay: boolean
  /** Precipitation in mm. */
  precipitation: number
}

/** Hourly weather for each day: 24 entries, from midnight. */
export type Weather = Map<DayKey, HourWeather[]>

/** A place on Earth. */
export type Position = {
  /** Degrees north. */
  latitude: number
  /** Degrees east. */
  longitude: number
}
