/**
 * Build an Open-Meteo hourly response for November and December 2026, using the mockups'
 * weather for the week of 30 November: rain on Wednesday afternoon, a high of 12° that day.
 */
export function openMeteoFixture(
  /** Omit this date to simulate a gap in the forecast. */
  missingDay?: string,
) {
  const time: string[] = []
  const temperature: number[] = []
  const code: number[] = []
  const isDay: number[] = []
  const precipitation: number[] = []
  for (
    let date = new Date(2026, 10, 1);
    date < new Date(2027, 0, 1);
    date.setDate(date.getDate() + 1)
  ) {
    const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    if (day === missingDay) continue
    const week = WEEK[day] ?? DEFAULT
    for (let hour = 0; hour < 24; hour++) {
      const condition = week.conditions[hour]
      time.push(`${day}T${pad(hour)}:00`)
      temperature.push(Math.round(curve(week, hour) * 10) / 10)
      code.push({ S: 0, P: 2, C: 3, R: 63 }[condition] ?? 0)
      isDay.push(hour >= 8 && hour < 17 ? 1 : 0)
      precipitation.push(condition === "R" ? 2 : 0)
    }
  }
  return {
    hourly: { time, temperature_2m: temperature, weather_code: code, is_day: isDay, precipitation },
  }
}

const pad = (n: number) => String(n).padStart(2, "0")

/** A smooth daily curve from the low at 7:00 to the high at 15:00 and back. */
const curve = ({ high, low }: DayPattern, hour: number) => {
  const phase = hour < 7 ? hour + 24 - 15 : hour < 15 ? hour - 7 : hour - 15
  const rising = hour >= 7 && hour < 15
  const f = (1 - Math.cos((Math.PI * phase) / (rising ? 8 : 16))) / 2
  return rising ? low + (high - low) * f : high - (high - low) * f
}

const DEFAULT: DayPattern = { high: 15, low: 8, conditions: "S".repeat(24) }

const WEEK: Record<string, DayPattern> = {
  "2026-11-30": DEFAULT,
  "2026-12-01": { high: 14, low: 9, conditions: "SSSSSSSSSSSSSPPPPPCCCCCC" },
  "2026-12-02": { high: 12, low: 9, conditions: "CCCCCCCCCCCCCCRRRRCCCCCC" },
  "2026-12-03": { high: 13, low: 7, conditions: "CCCCCCCCCCCPPPSSSSSSSSSS" },
  "2026-12-04": DEFAULT,
  "2026-12-05": { high: 16, low: 9, conditions: "S".repeat(24) },
  "2026-12-06": { high: 14, low: 10, conditions: "CCCCCCCCCCPPPPCCCCCCCCCC" },
}

/** A day's weather in the fixture. */
type DayPattern = {
  /** °C. */
  high: number
  /** °C. */
  low: number
  /** One letter per hour: S clear, P partly cloudy, C cloudy, R rain. */
  conditions: string
}
