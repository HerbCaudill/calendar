import { describe, expect, it } from "vitest"
import {
  addDays,
  atHour,
  daysBetween,
  formatDay,
  formatTimeRange,
  hourOf,
  isoWeek,
  startOfWeek,
} from ".."

describe("day arithmetic", () => {
  it("moves across month and year ends", () => {
    expect(addDays("2026-11-30", 2)).toBe("2026-12-02")
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31")
  })

  it("keeps whole days across the October daylight-saving change in Madrid", () => {
    expect(addDays("2026-10-24", 2)).toBe("2026-10-26")
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2)
  })

  it("starts weeks on Monday", () => {
    expect(startOfWeek("2026-12-02")).toBe("2026-11-30")
    expect(startOfWeek("2026-12-06")).toBe("2026-11-30")
    expect(startOfWeek("2026-11-30")).toBe("2026-11-30")
  })

  it("numbers ISO weeks", () => {
    expect(isoWeek("2026-12-02")).toBe(49)
    expect(isoWeek("2027-01-01")).toBe(53)
    expect(isoWeek("2027-01-04")).toBe(1)
  })
})

describe("hours in a day", () => {
  it("round-trips hours on an ordinary day", () => {
    expect(hourOf(atHour("2026-12-02", 16.5), "2026-12-02")).toBe(16.5)
    expect(formatTimeRange(atHour("2026-12-02", 9.25), atHour("2026-12-02", 17))).toBe("9:15–17:00")
  })

  it("measures wall-clock hours on a daylight-saving day", () => {
    expect(hourOf(atHour("2026-10-25", 23), "2026-10-25")).toBe(23)
  })

  it("measures the next day's times past 24", () => {
    expect(hourOf(atHour("2026-12-03", 1), "2026-12-02")).toBe(25)
  })
})

describe("formatDay", () => {
  it("writes days the way the mockups do", () => {
    expect(formatDay("2026-12-02", "long")).toBe("Wednesday 2 December")
    expect(formatDay("2026-12-02", "monthYear")).toBe("December 2026")
    expect(formatDay("2026-11-23", "dayMonth")).toBe("23 Nov")
  })
})
