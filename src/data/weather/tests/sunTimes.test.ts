import { describe, expect, it } from "vitest"
import { sunTimes } from "../sunTimes"

const BARCELONA = { latitude: 41.3874, longitude: 2.1686 }

describe("sunTimes", () => {
  it("finds Barcelona's winter sunrise and sunset in local hours", () => {
    const { sunrise, sunset } = sunTimes("2026-12-02", BARCELONA)!
    // Open-Meteo gives 7:58 and 17:22.
    expect(sunrise).toBeCloseTo(7 + 58 / 60, 1)
    expect(sunset).toBeCloseTo(17 + 22 / 60, 1)
  })

  it("follows summer time", () => {
    const { sunrise, sunset } = sunTimes("2026-06-21", BARCELONA)!
    // Published times: 6:18 and 21:29.
    expect(sunrise).toBeCloseTo(6 + 18 / 60, 1)
    expect(sunset).toBeCloseTo(21 + 29 / 60, 1)
  })

  it("has no sunrise during the polar night", () => {
    expect(sunTimes("2026-12-21", { latitude: 78.2, longitude: 15.6 })).toBeNull()
  })
})
