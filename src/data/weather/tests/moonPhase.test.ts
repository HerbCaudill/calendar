import { describe, expect, it } from "vitest"
import { moonPhase } from "../moonPhase"

describe("moonPhase", () => {
  // NASA's phase catalog lists last quarter on 1 December 2026 at 06:09 UTC.
  it("shows a principal phase only on the date it occurs", () => {
    expect(moonPhase("2026-11-30")).toBe(5)
    expect(moonPhase("2026-12-01")).toBe(6)
    expect(moonPhase("2026-12-02")).toBe(7)
  })

  it("recognizes the new moon when the phase wraps around", () => {
    expect(moonPhase("2026-11-08")).toBe(7)
    expect(moonPhase("2026-11-09")).toBe(0)
    expect(moonPhase("2026-11-10")).toBe(1)
  })
})
