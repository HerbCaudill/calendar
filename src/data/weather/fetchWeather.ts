import { parseOpenMeteo, type OpenMeteoResponse } from "./parseOpenMeteo"
import type { Position, Weather } from "./types"

/** Fetch hourly weather from Open-Meteo for the past month and the next 16 days, in local time. */
export async function fetchWeather(
  /** Where. */
  { latitude, longitude }: Position,
): Promise<Weather> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    hourly: "temperature_2m,weather_code,is_day,precipitation",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    past_days: "31",
    forecast_days: "16",
  })
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`)
  if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}`)
  return parseOpenMeteo((await response.json()) as OpenMeteoResponse)
}
