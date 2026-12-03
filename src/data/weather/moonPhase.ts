import { atHour, type DayKey } from "@/lib/dates"

/** Estimate the phase on a local date, numbered from new moon (0) to waning crescent (7). */
export function moonPhase(
  /** The calendar date. */
  day: DayKey,
) {
  const start = quarterAt(atHour(day, 0).getTime())
  const end = quarterAt(atHour(day, 24).getTime() - 1)
  const phase = ((end % 4) + 4) % 4
  return phase * 2 + (start === end ? 1 : 0)
}

/** Count quarter turns of lunar elongation, retaining the cycle number across new moon. */
function quarterAt(time: number) {
  const days = (time - EPOCH) / 86_400_000
  const solarAnomaly = 356.047 + 0.9856002585 * days
  const lunarAnomaly = 115.3654 + 13.0649929509 * days
  const meanElongation = -80.4358 + 12.1907491129 * days
  const solarCorrection = 1.915 * sin(solarAnomaly) + 0.02 * sin(2 * solarAnomaly)
  // Keep the largest terms from Schlyter's lunar longitude approximation.
  // https://stjarnhimlen.se/comp/tutorial.html
  const lunarCorrection =
    6.289 * sin(lunarAnomaly) +
    0.214 * sin(2 * lunarAnomaly) +
    1.274 * sin(2 * meanElongation - lunarAnomaly) +
    0.658 * sin(2 * meanElongation) -
    0.186 * sin(solarAnomaly)
  return Math.floor((meanElongation + lunarCorrection - solarCorrection) / 90)
}

/** Take the sine of an orbital angle in degrees. */
const sin = (angle: number) => Math.sin((angle * Math.PI) / 180)

const EPOCH = Date.UTC(1999, 11, 31)
