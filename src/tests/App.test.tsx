import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { App } from "@/App"
import { updateHolds } from "@/components/updateHolds"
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

describe("groups", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2026, 11, 2, 10, 40))
    localStorage.clear()
  })
  afterEach(() => vi.useRealTimers())

  it("creates a group from other people's calendars", async () => {
    const user = userEvent.setup()
    renderApp()
    await user.click(await screen.findByRole("button", { name: "New group" }))
    const dialog = screen.getByRole("dialog", { name: "New group" })
    await user.type(within(dialog).getByLabelText("Name"), "Board")
    await user.click(within(dialog).getByRole("checkbox", { name: "Shane" }))
    await user.click(within(dialog).getByRole("checkbox", { name: "Brent" }))
    await user.click(within(dialog).getByRole("button", { name: "Save" }))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(screen.getByRole("radiogroup", { name: "Board display" })).toBeInTheDocument()
  })

  it("renames and deletes a group", async () => {
    const user = userEvent.setup()
    renderApp()
    await user.click(await screen.findByRole("button", { name: "Edit Family" }))
    const dialog = screen.getByRole("dialog", { name: "Edit group" })
    const name = within(dialog).getByLabelText("Name")
    await user.clear(name)
    await user.type(name, "Caudills{Enter}")
    expect(screen.getByRole("radiogroup", { name: "Caudills display" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Edit Caudills" }))
    await user.click(screen.getByRole("button", { name: "Delete group" }))
    expect(screen.queryByRole("radiogroup", { name: "Caudills display" })).not.toBeInTheDocument()
  })

  it("keeps groups after a reload", async () => {
    const user = userEvent.setup()
    const { unmount } = renderApp()
    await user.click(await screen.findByRole("button", { name: "Edit Family" }))
    await user.click(screen.getByRole("button", { name: "Delete group" }))
    unmount()
    renderApp()
    expect(screen.queryByRole("radiogroup", { name: "Family display" })).not.toBeInTheDocument()
  })
})

describe("editing", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2026, 11, 2, 10, 40))
    localStorage.clear()
  })
  afterEach(() => vi.useRealTimers())

  const openAgenda = async () => {
    const user = userEvent.setup()
    renderApp()
    await user.keyboard("a")
    await screen.findByRole("button", { name: /Dentist/ })
    return user
  }

  it("creates an event from the keyboard, at the next hour today", async () => {
    const user = await openAgenda()
    const newEvent = screen.getByRole("button", { name: /New event/ })
    expect(within(newEvent).getByText("C")).toBeInTheDocument()
    await user.keyboard("c")
    const dialog = screen.getByRole("dialog", { name: "New event" })
    await user.type(within(dialog).getByLabelText("Title"), "Plan a picnic{Enter}")
    expect(
      await screen.findByRole("button", { name: /11:00–12:00.*Plan a picnic/ }),
    ).toBeInTheDocument()
  })

  it("edits the selected event", async () => {
    const user = await openAgenda()
    await user.click(screen.getByRole("button", { name: /Dentist/ }))
    await user.keyboard("e")
    const title = within(screen.getByRole("dialog", { name: "Edit event" })).getByLabelText("Title")
    await user.clear(title)
    await user.type(title, "Dentist – cleaning{Enter}")
    expect(await screen.findByRole("article", { name: "Dentist – cleaning" })).toBeInTheDocument()
  })

  it("deletes this and following occurrences of a recurring event", async () => {
    const user = await openAgenda()
    const standups = () => screen.getAllByRole("button", { name: /16:00–16:15.*Standup/ }).length
    const before = standups()
    const wednesday = within(screen.getByRole("region", { name: "Wednesday 2 December" }))
    await user.click(wednesday.getByRole("button", { name: /Standup/ }))
    await user.keyboard("{Backspace}")
    const dialog = screen.getByRole("dialog", { name: "Delete recurring event" })
    await user.click(within(dialog).getByLabelText("This and following events"))
    await user.click(within(dialog).getByRole("button", { name: "Delete" }))
    await vi.waitFor(() => expect(standups()).toBeLessThan(before))
    expect(screen.getByRole("region", { name: "Tuesday 1 December" })).toHaveTextContent("Standup")
    expect(screen.getByRole("region", { name: "Thursday 3 December" })).not.toHaveTextContent(
      "Standup",
    )
  })

  it("replies to an invitation", async () => {
    const user = await openAgenda()
    await user.click(screen.getByRole("button", { name: /1:1 with Brent/ }))
    await user.click(screen.getByRole("button", { name: "Maybe" }))
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Maybe" })).toHaveAttribute("aria-pressed", "true"),
    )
  })

  it("keeps the original reply if I change my mind before saving", async () => {
    const fixtures = createFixtureSource()
    const update = vi.spyOn(fixtures, "updateEvent")
    render(<App store={createCalendarStore(fixtures)} defaultGroups={[]} />)
    const user = userEvent.setup()
    await user.keyboard("a")
    await user.click(await screen.findByRole("button", { name: /1:1 with Brent/ }))
    await user.click(screen.getByRole("button", { name: "Accept" }))
    await user.keyboard("e")
    const editor = within(screen.getByRole("dialog", { name: "Edit event" }))
    await user.click(editor.getByRole("button", { name: "Decline" }))
    await user.click(editor.getByRole("button", { name: "Accept" }))
    await user.click(editor.getByRole("button", { name: "Save" }))
    expect(update).not.toHaveBeenCalled()
  })

  it("can accept every occurrence of a recurring invitation", async () => {
    const fixtures = createFixtureSource()
    await fixtures.createEvent!({
      calendarId: "herb",
      title: "Check-in",
      start: new Date(2026, 11, 2, 10),
      end: new Date(2026, 11, 2, 11),
      allDay: false,
      recurrence: ["RRULE:FREQ=DAILY;COUNT=2"],
      attendees: [{ name: "Herb", self: true, response: "needsAction" }],
    })
    render(<App store={createCalendarStore(fixtures)} defaultGroups={[]} />)
    const user = userEvent.setup()
    await user.keyboard("a")
    const meetings = await screen.findAllByRole("button", { name: /Check-in/ })
    await user.click(meetings[0])
    await user.click(screen.getByRole("button", { name: "Accept" }))
    const dialog = within(screen.getByRole("dialog", { name: "Reply to recurring invitation" }))
    expect(dialog.getAllByRole("radio")).toHaveLength(2)
    await user.click(dialog.getByLabelText("All events"))
    await user.click(dialog.getByRole("button", { name: "Send reply" }))
    await user.click(meetings[1])
    expect(screen.getByRole("article")).toHaveTextContent("Accepted")
  })
})

describe("leaving with unsaved work", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2026, 11, 2, 10, 40))
    localStorage.clear()
  })
  afterEach(() => vi.useRealTimers())

  /** Whether a reload, such as an app update, may go ahead now. */
  const leaveAllowed = () => {
    const leaving = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(leaving)
    return !leaving.defaultPrevented
  }

  it("holds while the event editor has changes", async () => {
    const user = userEvent.setup()
    renderApp()
    await user.keyboard("a")
    await screen.findByRole("button", { name: /Dentist/ })
    await user.keyboard("c")
    const dialog = screen.getByRole("dialog", { name: "New event" })
    expect(leaveAllowed()).toBe(true)
    await user.type(within(dialog).getByLabelText("Title"), "Plan a picnic")
    expect(leaveAllowed()).toBe(false)
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(leaveAllowed()).toBe(true)
  })

  it("holds updates, without asking before leaving, while a guest is half typed", async () => {
    const user = userEvent.setup()
    renderApp()
    await user.keyboard("a")
    await screen.findByRole("button", { name: /Dentist/ })
    await user.keyboard("c")
    const dialog = screen.getByRole("dialog", { name: "New event" })
    const guest = within(dialog).getByPlaceholderText("Name or email")
    await user.type(guest, "Bre")
    expect(updateHolds.size).toBe(1)
    expect(leaveAllowed()).toBe(true)
    await user.clear(guest)
    expect(updateHolds.size).toBe(0)
  })

  it("holds while a group has changes", async () => {
    const user = userEvent.setup()
    renderApp()
    await user.click(await screen.findByRole("button", { name: "New group" }))
    const dialog = screen.getByRole("dialog", { name: "New group" })
    expect(leaveAllowed()).toBe(true)
    await user.type(within(dialog).getByLabelText("Name"), "Board")
    expect(leaveAllowed()).toBe(false)
  })

  it("holds while asking which occurrences a change applies to", async () => {
    const fixtures = createFixtureSource()
    await fixtures.createEvent!({
      calendarId: "herb",
      title: "Check-in",
      start: new Date(2026, 11, 2, 10),
      end: new Date(2026, 11, 2, 11),
      allDay: false,
      recurrence: ["RRULE:FREQ=DAILY;COUNT=2"],
      attendees: [{ name: "Herb", self: true, response: "needsAction" }],
    })
    render(<App store={createCalendarStore(fixtures)} defaultGroups={[]} />)
    const user = userEvent.setup()
    await user.keyboard("a")
    const meetings = await screen.findAllByRole("button", { name: /Check-in/ })
    await user.click(meetings[0])
    await user.click(screen.getByRole("button", { name: "Accept" }))
    screen.getByRole("dialog", { name: "Reply to recurring invitation" })
    expect(leaveAllowed()).toBe(false)
  })

  it("holds until a change has saved", async () => {
    const fixtures = createFixtureSource()
    let finish = () => {}
    const saved = new Promise<void>(resolve => (finish = resolve))
    const create = fixtures.createEvent!.bind(fixtures)
    vi.spyOn(fixtures, "createEvent").mockImplementation(async draft => {
      await saved
      return create(draft)
    })
    render(<App store={createCalendarStore(fixtures)} defaultGroups={[]} />)
    const user = userEvent.setup()
    await user.keyboard("a")
    await user.keyboard("c")
    const dialog = screen.getByRole("dialog", { name: "New event" })
    await user.type(within(dialog).getByLabelText("Title"), "Plan a picnic{Enter}")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(leaveAllowed()).toBe(false)
    finish()
    await vi.waitFor(() => expect(leaveAllowed()).toBe(true))
  })
})
