import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { App } from "@/App"
import { createCalendarStore } from "@/data/createCalendarStore"
import { createFixtureSource } from "@/data/fixtures/createFixtureSource"
import { fixtureData } from "@/data/fixtures/fixtureData"

const renderApp = () => {
  const fixtures = createFixtureSource()
  return render(
    <App store={createCalendarStore(fixtures, fixtures)} defaultGroups={fixtureData.groups} />,
  )
}

describe("App", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2026, 11, 2, 10, 40))
    localStorage.clear()
  })
  afterEach(() => vi.useRealTimers())

  it("opens on this week, titled by its month and week number", async () => {
    renderApp()
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("December 2026")
    expect(screen.getByText("Week 49")).toBeInTheDocument()
    expect(await screen.findByLabelText("Calendar design review, 17:00–18:00")).toBeInTheDocument()
  })

  it("switches views from the keyboard", async () => {
    const user = userEvent.setup()
    renderApp()
    await user.keyboard("m")
    expect(screen.getByRole("button", { name: "Month", pressed: true })).toBeInTheDocument()
    await user.keyboard("a")
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Agenda")
  })

  it("shows an agenda event's details when it's selected", async () => {
    const user = userEvent.setup()
    renderApp()
    await user.keyboard("a")
    await user.click(await screen.findByRole("button", { name: /Calendar design review/ }))
    const detail = screen.getByRole("article", { name: "Calendar design review" })
    expect(detail).toHaveTextContent("Wednesday 2 December · 17:00–18:00")
    expect(detail).toHaveTextContent("Brent KellerMaybe")
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("article")).not.toBeInTheDocument()
  })

  it("selects the next upcoming event with the down arrow", async () => {
    const user = userEvent.setup()
    renderApp()
    await user.keyboard("a")
    await screen.findByRole("button", { name: /Dentist/ })
    await user.keyboard("{ArrowDown}")
    expect(screen.getByRole("article")).toHaveAccessibleName("Dentist")
  })
})
