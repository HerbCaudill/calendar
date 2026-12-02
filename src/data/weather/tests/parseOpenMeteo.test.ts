import { describe, expect, it } from "vitest"
import { parseOpenMeteo } from "../parseOpenMeteo"

const hours = (day: string) =>
  Array.from({ length: 24 }, (_, h) => `${day}T${String(h).padStart(2, "0")}:00`)

describe("parseOpenMeteo", () => {
  it("groups hours by day with conditions from WMO codes, and clear nights", () => {
    const time = [...hours("2026-12-02")]
    const response = {
      hourly: {
        time,
        temperature_2m: time.map((_, h) => 8 + h / 4),
        weather_code: time.map((_, h) => (h === 14 ? 63 : h === 12 ? 2 : h === 13 ? 3 : 0)),
        is_day: time.map((_, h) => (h >= 8 && h < 17 ? 1 : 0)),
        precipitation: time.map((_, h) => (h === 14 ? 2 : 0)),
      },
    }
    const weather = parseOpenMeteo(response).get("2026-12-02")!
    expect(weather).toHaveLength(24)
    expect(weather.slice(11, 15).map(h => h.condition)).toEqual([
      "clear",
      "partly",
      "cloudy",
      "rain",
    ])
    expect(weather[2]).toMatchObject({ condition: "clear", isDay: false, temperature: 8.5 })
    expect(weather[14].precipitation).toBe(2)
  })
})
