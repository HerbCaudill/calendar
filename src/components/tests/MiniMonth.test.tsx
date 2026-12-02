import { render, screen } from "@testing-library/react"
import { MiniMonth } from "../MiniMonth"
import { describe, expect, it } from "vitest"

describe("MiniMonth", () => {
  it("starts its weeks on Sunday", () => {
    render(<MiniMonth today="2026-12-02" focus="2026-12-02" view="month" onSelectDay={() => {}} />)
    const days = screen.getAllByRole("button", { name: /day \d/ })
    expect(days[0]).toHaveAccessibleName(/Sunday/)
    expect(days[6]).toHaveAccessibleName(/Saturday/)
  })
})
