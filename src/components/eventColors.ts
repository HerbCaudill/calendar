import { contrastingTextColor } from "@/lib/contrastingTextColor"
import type { CSSProperties } from "react"

/** Match the calendar color while keeping text legible on a filled or white background. */
export function eventColors(
  /** Calendar or group color. */
  color: string,
  /** Show the appointment as an outline. */
  outlined = false,
  /** Lighten finished appointments in the hourly grid. */
  past = false,
): CSSProperties {
  if (outlined) {
    const ink =
      contrastingTextColor(color) === "#fff" ? color : `color-mix(in srgb, ${color} 55%, black)`
    return {
      backgroundColor: "#fff",
      borderColor: past ? `color-mix(in srgb, ${color} 50%, white)` : color,
      color: past ? "var(--color-stone-500)" : ink,
    }
  }
  if (past) return { backgroundColor: `color-mix(in srgb, ${color} 35%, white)`, color: "#000" }
  return { backgroundColor: color, color: contrastingTextColor(color) }
}
