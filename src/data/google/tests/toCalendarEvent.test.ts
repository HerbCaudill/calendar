import { describe, expect, it } from "vitest"
import { toCalendarEvent } from "../toCalendarEvent"

describe("toCalendarEvent", () => {
  it("reads a timed event with guests and a Zoom link", () => {
    const event = toCalendarEvent("herb", {
      id: "abc",
      summary: "Calendar design review",
      start: { dateTime: "2026-12-02T17:00:00+01:00" },
      end: { dateTime: "2026-12-02T18:00:00+01:00" },
      conferenceData: { entryPoints: [{ entryPointType: "video", uri: "https://zoom.us/j/1" }] },
      attendees: [
        { email: "a@example.com", displayName: "Leslie Sage", responseStatus: "accepted" },
        { email: "b@example.com", responseStatus: "tentative", organizer: true },
      ],
    })!
    expect(event).toMatchObject({
      id: "abc",
      calendarId: "herb",
      title: "Calendar design review",
      allDay: false,
      conferenceUrl: "https://zoom.us/j/1",
      attendees: [
        { name: "Leslie Sage", email: "a@example.com", response: "accepted" },
        { name: "b@example.com", email: "b@example.com", response: "tentative", organizer: true },
      ],
    })
    expect(event.start).toEqual(new Date(2026, 11, 2, 17))
  })

  it("reads an all-day event as local midnights", () => {
    const event = toCalendarEvent("holidays", {
      id: "h",
      summary: "Constitution Day",
      start: { date: "2026-12-06" },
      end: { date: "2026-12-07" },
    })!
    expect(event).toMatchObject({
      allDay: true,
      start: new Date(2026, 11, 6),
      end: new Date(2026, 11, 7),
    })
  })

  it("finds a Zoom link in the location when there's no conference data", () => {
    const event = toCalendarEvent("herb", {
      id: "z",
      location: "https://us02web.zoom.us/j/123?pwd=x",
      start: { dateTime: "2026-12-02T09:00:00Z" },
      end: { dateTime: "2026-12-02T10:00:00Z" },
    })!
    expect(event.conferenceUrl).toBe("https://us02web.zoom.us/j/123?pwd=x")
    expect(event.title).toBe("(No title)")
  })

  it("turns HTML notes into plain text", () => {
    const event = toCalendarEvent("herb", {
      id: "n",
      description: "<p>Agenda:</p><ul><li>Weather</li><li>Tasks &amp; snoozes</li></ul>",
      start: { dateTime: "2026-12-02T09:00:00Z" },
      end: { dateTime: "2026-12-02T10:00:00Z" },
    })!
    expect(event.description).toBe("Agenda:\n\n- Weather\n- Tasks & snoozes")
  })

  it("skips cancelled events", () => {
    expect(toCalendarEvent("herb", { id: "x", status: "cancelled" })).toBeNull()
  })
})
