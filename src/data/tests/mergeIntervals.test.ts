import { atHour } from "@/lib/dates"
import { describe, expect, it } from "vitest"
import { mergeIntervals } from "../mergeIntervals"

const span = (start: number, end: number) => ({
  start: atHour("2026-12-02", start),
  end: atHour("2026-12-02", end),
})

describe("mergeIntervals", () => {
  it("joins overlapping and touching spans and keeps gaps where everyone is free", () => {
    const merged = mergeIntervals([span(17, 18), span(15, 16), span(15.5, 16.25), span(18, 18.5)])
    expect(merged).toEqual([span(15, 16.25), span(17, 18.5)])
  })

  it("swallows spans inside others", () => {
    expect(mergeIntervals([span(9, 17), span(10, 11)])).toEqual([span(9, 17)])
  })
})
