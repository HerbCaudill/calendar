import { describe, expect, it } from "vitest"
import { dayExtremes } from "../dayExtremes"

describe("dayExtremes", () => {
  it("finds the high and low and the hours they happen", () => {
    const temps = [
      9, 8.5, 8, 7.4, 7.6, 8, 9, 10, 11, 12, 13, 14, 15, 14.8, 14, 13, 12, 11, 10, 10, 9, 9, 9, 9,
    ]
    const hours = temps.map(temperature => ({
      temperature,
      condition: "clear" as const,
      isDay: true,
      precipitation: 0,
    }))
    expect(dayExtremes(hours)).toEqual({
      high: { hour: 12, temperature: 15 },
      low: { hour: 3, temperature: 7.4 },
    })
  })
})
