import { linearRgbFromHex } from "./linearRgbFromHex"

/** Choose black or white text, whichever has higher contrast on the given sRGB color. */
export function contrastingTextColor(
  /** Opaque background color in hex. */
  color: string,
) {
  const [red, green, blue] = linearRgbFromHex(color)
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  return luminance > TEXT_COLOR_CROSSOVER ? "#000" : "#fff"
}

/** Relative luminance where white and black text have equal contrast. */
const TEXT_COLOR_CROSSOVER = Math.sqrt(0.05 * 1.05) - 0.05
