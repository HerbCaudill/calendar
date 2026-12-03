import { expect, it } from "vitest"
import { calendarPalette } from "../calendarPalette"
import { contrastingTextColor } from "../contrastingTextColor"

it("offers the Tailwind hues in columns and shades 400–900 in rows", () => {
  const hues = [
    "Red",
    "Orange",
    "Amber",
    "Yellow",
    "Lime",
    "Green",
    "Emerald",
    "Teal",
    "Cyan",
    "Sky",
    "Blue",
    "Indigo",
    "Violet",
    "Purple",
    "Fuchsia",
    "Pink",
    "Rose",
    "Slate",
  ]
  expect(calendarPalette.map(row => row.map(swatch => swatch.label))).toEqual(
    [400, 500, 600, 700, 800, 900].map(shade => hues.map(hue => `${hue} ${shade}`)),
  )
  const colors = calendarPalette.flat().map(swatch => swatch.color)
  expect(new Set(colors).size).toBe(colors.length)
  expect(calendarPalette[0][1].color).toBe("#ff8904")
  expect(calendarPalette[0][3].color).toBe("#fdc700")
})

it("gives event text at least 4.5:1 contrast on every swatch", () => {
  for (const { color, label } of calendarPalette.flat()) {
    const luminance = relativeLuminance(color)
    const contrast =
      contrastingTextColor(color) === "#fff" ? 1.05 / (luminance + 0.05) : (luminance + 0.05) / 0.05
    expect(contrast, label).toBeGreaterThanOrEqual(4.5)
  }
})

/** Calculate the relative luminance of an sRGB hex color for the contrast ratio. */
function relativeLuminance(
  /** Six-digit swatch color. */
  color: string,
) {
  const [red, green, blue] = color
    .slice(1)
    .match(/../g)!
    .map(hex => {
      const channel = Number.parseInt(hex, 16) / 255
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
  return red * 0.2126 + green * 0.7152 + blue * 0.0722
}
