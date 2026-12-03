import type { Condition } from "@/data/weather/types"

/** Fill for an hour of the conditions strip. */
export function conditionFill(
  /** Sky conditions. */
  condition: Condition,
  /** Whether the sun is up. */
  isDay: boolean,
) {
  if (!isDay) return "#262626"
  if (condition === "clear") return SUN
  if (condition === "partly")
    return `repeating-linear-gradient(90deg, ${SUN} 0 4px, #c4bfb9 4px 8px)`
  if (condition === "cloudy") return "#bdb7b1"
  if (condition === "snow")
    return "repeating-linear-gradient(135deg, #e7e5e4 0 3px, #9fb5d1 3px 5px)"
  return "repeating-linear-gradient(135deg, #2f7de1 0 3px, #8dbcf2 3px 5px)"
}

const SUN = "#f5b80f"
