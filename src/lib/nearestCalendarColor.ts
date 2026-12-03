import { calendarPalette } from "./calendarPalette"
import { linearRgbFromHex } from "./linearRgbFromHex"

/** Find the closest calendar swatch by Euclidean distance in OKLab. */
export function nearestCalendarColor(
  /** Opaque background color in sRGB hex. */
  color: string,
) {
  const [lightness, a, b] = toOKLab(color)
  let closest = palette[0].color
  let minimum = Infinity
  for (const { color, lab } of palette) {
    const distance = (lightness - lab[0]) ** 2 + (a - lab[1]) ** 2 + (b - lab[2]) ** 2
    if (distance < minimum) {
      closest = color
      minimum = distance
    }
  }
  return closest
}

/** Convert the linear sRGB channels using https://bottosson.github.io/posts/oklab/. */
function toOKLab(
  /** Opaque background color in sRGB hex. */
  color: string,
) {
  const [red, green, blue] = linearRgbFromHex(color)
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

const palette = calendarPalette.flat().map(({ color }) => ({ color, lab: toOKLab(color) }))
