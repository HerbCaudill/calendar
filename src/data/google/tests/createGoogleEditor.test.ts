import { describe, expect, it, vi } from "vitest"
import type { CalendarEvent } from "../../types"
import type { GoogleApi } from "../createGoogleApi"
import { createGoogleEditor } from "../createGoogleEditor"

describe("createGoogleEditor", () => {
  it("creates a timed event with the local time zone", async () => {
    const { editor, api } = setup()
    await editor.createEvent({
      calendarId: "herb@example.com",
      title: "Lunch",
      start: new Date("2026-12-03T13:00:00+01:00"),
      end: new Date("2026-12-03T14:00:00+01:00"),
      allDay: false,
    })
    expect(api.post).toHaveBeenCalledWith("/calendars/herb%40example.com/events", {
      summary: "Lunch",
      start: { dateTime: "2026-12-03T12:00:00.000Z", timeZone: "Europe/Madrid" },
      end: { dateTime: "2026-12-03T13:00:00.000Z", timeZone: "Europe/Madrid" },
    })
  })

  it("moves one event and tells its guests", async () => {
    const { editor, api } = setup()
    await editor.updateEvent(review, { start: at("17:30"), end: at("18:30") }, "this")
    expect(api.patch).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events/review",
      {
        start: { dateTime: "2026-12-02T16:30:00.000Z", timeZone: "Europe/Madrid" },
        end: { dateTime: "2026-12-02T17:30:00.000Z", timeZone: "Europe/Madrid" },
      },
      { sendUpdates: "all" },
    )
  })

  it("moves every occurrence by shifting the series", async () => {
    const { editor, api } = setup()
    await editor.updateEvent(standup, { start: at("15:00"), end: at("15:15") }, "all")
    expect(api.patch).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events/standup",
      {
        start: { dateTime: "2026-11-02T14:00:00.000Z", timeZone: "Europe/Madrid" },
        end: { dateTime: "2026-11-02T14:15:00.000Z", timeZone: "Europe/Madrid" },
      },
      { sendUpdates: "all" },
    )
  })

  it("splits a series to move this and following occurrences", async () => {
    const { editor, api } = setup()
    await editor.updateEvent(standup, { start: at("15:00"), end: at("15:15") }, "following")
    expect(api.patch).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events/standup",
      { recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;UNTIL=20261202T145959Z"] },
      { sendUpdates: "all" },
    )
    expect(api.post).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events",
      {
        summary: "Standup",
        attendees: [{ email: "leslie@example.com" }],
        recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"],
        start: { dateTime: "2026-12-02T14:00:00.000Z", timeZone: "Europe/Madrid" },
        end: { dateTime: "2026-12-02T14:15:00.000Z", timeZone: "Europe/Madrid" },
      },
      { sendUpdates: "all" },
    )
  })

  it("ends a series to delete this and following occurrences", async () => {
    const { editor, api } = setup()
    await editor.deleteEvent(standup, "following")
    expect(api.patch).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events/standup",
      { recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;UNTIL=20261202T145959Z"] },
      { sendUpdates: "all" },
    )
    expect(api.delete).not.toHaveBeenCalled()
  })

  it("deletes a whole series", async () => {
    const { editor, api } = setup()
    await editor.deleteEvent(standup, "all")
    expect(api.delete).toHaveBeenCalledWith("/calendars/herb%40example.com/events/standup", {
      sendUpdates: "all",
    })
  })

  it("replies to an invitation, keeping the other guests", async () => {
    const { editor, api } = setup()
    await editor.respond(review, "tentative")
    expect(api.patch).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events/review",
      {
        attendees: [
          { email: "herb@example.com", self: true, responseStatus: "tentative" },
          { email: "leslie@example.com", responseStatus: "accepted" },
        ],
      },
      { sendUpdates: "all" },
    )
  })
})

const at = (time: string) => new Date(`2026-12-02T${time}:00+01:00`)

/** A fake API holding the standup series and the review's guest list. */
const setup = () => {
  const get = vi.fn(async (path: string) =>
    path.endsWith("/standup")
      ? {
          id: "standup",
          summary: "Standup",
          attendees: [{ email: "leslie@example.com" }],
          recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;COUNT=200"],
          start: { dateTime: "2026-11-02T16:00:00+01:00", timeZone: "Europe/Madrid" },
          end: { dateTime: "2026-11-02T16:15:00+01:00", timeZone: "Europe/Madrid" },
        }
      : {
          id: "review",
          attendees: [
            { email: "herb@example.com", self: true, responseStatus: "needsAction" },
            { email: "leslie@example.com", responseStatus: "accepted" },
          ],
        },
  )
  const api = {
    get,
    post: vi.fn(async () => ({})),
    patch: vi.fn(async () => ({})),
    delete: vi.fn(async () => undefined),
  } as unknown as GoogleApi
  return { editor: createGoogleEditor(api, "Europe/Madrid"), api }
}

const review: CalendarEvent = {
  id: "review",
  calendarId: "herb@example.com",
  title: "Review",
  start: at("17:00"),
  end: at("18:00"),
  allDay: false,
  attendees: [{ name: "Leslie", email: "leslie@example.com", response: "accepted" }],
}

const standup: CalendarEvent = {
  id: "standup_20261202T150000Z",
  calendarId: "herb@example.com",
  title: "Standup",
  start: at("16:00"),
  end: at("16:15"),
  allDay: false,
  recurringEventId: "standup",
  originalStart: at("16:00"),
}
