import type { HourWeather } from "./types"

/** Find a day's high and low temperatures and the hours they happen. */
export function dayExtremes(
  /** The day's hours, from midnight. */
  hours: HourWeather[],
) {
  const pick = (better: (a: number, b: number) => boolean) =>
    hours.reduce(
      (best, { temperature }, hour) =>
        better(temperature, best.temperature) ? { hour, temperature } : best,
      { hour: 0, temperature: hours[0].temperature },
    )
  return { high: pick((a, b) => a > b), low: pick((a, b) => a < b) }
}
