import { atHour } from "@/lib/dates"
import { describe, expect, it } from "vitest"
import { layoutTimed } from "../layoutTimed"

const item = (id: string, start: number, end: number) => ({
  id,
  start: atHour("2026-12-02", start),
  end: atHour("2026-12-02", end),
})

describe("layoutTimed", () => {
  it("gives lone items the full width", () => {
    const [placed] = layoutTimed([item("a", 9, 10)])
    expect(placed).toMatchObject({ column: 0, columns: 1 })
  })

  it("puts overlapping items side by side and reuses freed columns", () => {
    const placed = layoutTimed([item("a", 9, 11), item("b", 9.5, 10), item("c", 10, 10.5)])
    const byId = Object.fromEntries(placed.map(p => [p.item.id, p]))
    expect(byId.a).toMatchObject({ column: 0, columns: 2 })
    expect(byId.b).toMatchObject({ column: 1, columns: 2 })
    expect(byId.c).toMatchObject({ column: 1, columns: 2 })
  })

  it("lays out separate clusters independently", () => {
    const placed = layoutTimed([item("a", 9, 10), item("b", 9.5, 10), item("c", 12, 13)])
    expect(placed.find(p => p.item.id === "c")).toMatchObject({ column: 0, columns: 1 })
  })
})
