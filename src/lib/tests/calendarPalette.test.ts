import { expect, it } from "vitest"
import { calendarPalette } from "../calendarPalette"
import { contrastingTextColor } from "../contrastingTextColor"

it("offers distinct calendar swatches that support white strip text", () => {
  const colors = calendarPalette.flat().map(swatch => swatch.color)
  expect(new Set(colors).size).toBe(colors.length)
  for (const color of colors) expect(contrastingTextColor(color), color).toBe("#fff")
})
