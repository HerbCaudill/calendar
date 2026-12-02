import { hourOf, type DayKey } from "@/lib/dates"
import type { Position } from "./types"

/** Work out local sunrise and sunset as hours after midnight; null when the sun doesn't rise or set. */
export function sunTimes(
  /** The day. */
  day: DayKey,
  /** Where. */
  { latitude, longitude }: Position,
) {
  // The sunrise equation, as NOAA's simplified solar calculator uses it.
  const [year, month, date] = day.split("-").map(Number)
  const n = (Date.UTC(year, month - 1, date, 12) - Date.UTC(2000, 0, 1, 12)) / 86_400_000
  const meanSolarNoon = n - longitude / 360
  const anomaly = (357.5291 + 0.98560028 * meanSolarNoon) % 360
  const m = rad(anomaly)
  const center = 1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m)
  const lambda = rad((anomaly + center + 180 + 102.9372) % 360)
  const transit = 2451545 + meanSolarNoon + 0.0053 * Math.sin(m) - 0.0069 * Math.sin(2 * lambda)
  const declination = Math.asin(Math.sin(lambda) * Math.sin(rad(23.4397)))
  const phi = rad(latitude)
  const cosHourAngle =
    (Math.sin(rad(-0.833)) - Math.sin(phi) * Math.sin(declination)) /
    (Math.cos(phi) * Math.cos(declination))
  if (Math.abs(cosHourAngle) > 1) return null
  const halfDay = Math.acos(cosHourAngle) / (2 * Math.PI)
  const toHour = (julian: number) => hourOf(new Date((julian - 2440587.5) * 86_400_000), day)
  return { sunrise: toHour(transit - halfDay), sunset: toHour(transit + halfDay) }
}

const rad = (degrees: number) => (degrees * Math.PI) / 180
