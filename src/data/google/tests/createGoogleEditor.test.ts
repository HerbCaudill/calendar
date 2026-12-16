import { describe, expect, it, vi } from "vitest"
import type { CalendarEvent } from "../../types"
import type { GoogleApi } from "../createGoogleApi"
import { createGoogleEditor } from "../createGoogleEditor"
import { toCalendarEvent } from "../toCalendarEvent"
import type { GoogleEvent } from "../types"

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
    expect(api.post).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events",
      {
        summary: "Lunch",
        reminders: { useDefault: true },
        start: { dateTime: "2026-12-03T12:00:00.000Z", timeZone: "Europe/Madrid" },
        end: { dateTime: "2026-12-03T13:00:00.000Z", timeZone: "Europe/Madrid" },
      },
      undefined,
    )
  })

  it("round-trips Markdown and clears a removed description", async () => {
    const { editor, api } = setup()
    const description = "**Bring** the `<card>` & the [form](https://example.com/?a=1&b=2)."
    await editor.createEvent({ ...review, description })
    const body = vi.mocked(api.post).mock.calls[0][1] as GoogleEvent
    expect(body.description).toBe(
      "**Bring** the `&lt;card&gt;` &amp; the [form](https://example.com/?a=1&amp;b=2).",
    )
    expect(toCalendarEvent(review.calendarId, { ...body, id: review.id })?.description).toBe(
      description,
    )

    await editor.updateEvent({ ...review, description }, { description: undefined }, "this")
    expect(api.patch).toHaveBeenLastCalledWith(
      "/calendars/herb%40example.com/events/review",
      { description: "" },
      { sendUpdates: "all" },
    )
  })

  it("inserts a Zoom conference with one video entry point", async () => {
    const { editor, api } = setup()
    await editor.createEvent({
      calendarId: review.calendarId,
      title: review.title,
      start: review.start,
      end: review.end,
      allDay: false,
      conferenceUrl: zoomConference.entryPoints[0].uri,
    })
    expect(api.post).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events",
      {
        summary: "Review",
        reminders: { useDefault: true },
        start: { dateTime: "2026-12-02T16:00:00.000Z", timeZone: "Europe/Madrid" },
        end: { dateTime: "2026-12-02T17:00:00.000Z", timeZone: "Europe/Madrid" },
        conferenceData: zoomConference,
      },
      { conferenceDataVersion: 1 },
    )
  })

  it("attaches and clears a Zoom conference on an existing event", async () => {
    const { editor, api } = setup()
    const conferenceUrl = zoomConference.entryPoints[0].uri
    await editor.updateEvent(review, { conferenceUrl }, "this")
    await editor.updateEvent({ ...review, conferenceUrl }, { conferenceUrl: undefined }, "this")

    expect(api.patch).toHaveBeenNthCalledWith(
      1,
      "/calendars/herb%40example.com/events/review",
      { conferenceData: zoomConference },
      { sendUpdates: "all", conferenceDataVersion: 1 },
    )
    expect(api.patch).toHaveBeenNthCalledWith(
      2,
      "/calendars/herb%40example.com/events/review",
      { conferenceData: null },
      { sendUpdates: "all", conferenceDataVersion: 1 },
    )
  })

  it("writes inherited, overridden and explicitly removed notifications", async () => {
    const { editor, api } = setup()
    await editor.createEvent(review)
    expect(vi.mocked(api.post).mock.calls[0][1]).toMatchObject({ reminders: { useDefault: true } })

    const reminders = [{ method: "email", minutes: 120 }] as const
    await editor.updateEvent(review, { reminders: [...reminders] }, "this")
    expect(vi.mocked(api.patch).mock.calls[0][1]).toEqual({
      reminders: { useDefault: false, overrides: reminders },
    })

    await editor.updateEvent(review, { reminders: [] }, "this")
    expect(vi.mocked(api.patch).mock.calls[1][1]).toEqual({
      reminders: { useDefault: false, overrides: [] },
    })
  })

  it("writes a recurring event with its selected start and end time zones", async () => {
    const { editor, api } = setup()
    await editor.createEvent({
      ...review,
      startTimeZone: "America/New_York",
      endTimeZone: "America/Chicago",
      recurrence: ["RRULE:FREQ=WEEKLY"],
    })
    expect(vi.mocked(api.post).mock.calls[0][1]).toMatchObject({
      start: { timeZone: "America/New_York", dateTime: review.start.toISOString() },
      end: { timeZone: "America/Chicago", dateTime: review.end.toISOString() },
      recurrence: ["RRULE:FREQ=WEEKLY"],
    })
  })

  it("loads the series rule and zones while keeping the occurrence's edit fields", async () => {
    const { editor, api } = setup()
    vi.mocked(api.get).mockResolvedValueOnce({
      id: standup.id,
      summary: "Changed standup",
      recurringEventId: "standup",
      start: { dateTime: "2026-12-02T16:30:00+01:00" },
      end: { dateTime: "2026-12-02T16:45:00+01:00" },
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 0 }] },
    })
    expect(await editor.readEventForEditing(standup)).toMatchObject({
      title: "Changed standup",
      start: at("16:30"),
      startTimeZone: "Europe/Madrid",
      endTimeZone: "Europe/Madrid",
      recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;COUNT=200"],
      reminders: [{ method: "popup", minutes: 0 }],
    })
  })

  it("keeps the original series when creating the replacement fails", async () => {
    const { editor, api } = setup()
    vi.mocked(api.post).mockRejectedValueOnce(new Error("Could not save"))
    await expect(editor.updateEvent(standup, { recurrence: [] }, "following")).rejects.toThrow(
      "Could not save",
    )
    expect(api.patch).not.toHaveBeenCalled()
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

  it("sends an invitation when creating an event with a guest", async () => {
    const { editor, api } = setup()
    await editor.createEvent({
      ...review,
      attendees: [{ name: "New Guest", email: "guest@example.com", response: "needsAction" }],
    })
    expect(api.post).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events",
      expect.objectContaining({
        attendees: [{ email: "guest@example.com", displayName: "New Guest" }],
      }),
      { sendUpdates: "all" },
    )
  })

  it("adds and removes guests while retaining the latest RSVPs of other guests", async () => {
    const { editor, api } = setup()
    await editor.updateEvent(
      {
        ...review,
        attendees: [
          ...review.attendees!,
          { name: "Shane", email: "shane@example.com", response: "accepted" },
        ],
      },
      {
        attendees: [
          { ...review.attendees![0], response: "needsAction" },
          { name: "New Guest", email: "guest@example.com", response: "needsAction" },
        ],
      },
      "this",
    )
    expect(api.patch).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events/review",
      {
        attendees: [
          { email: "herb@example.com", self: true, responseStatus: "needsAction" },
          { email: "leslie@example.com", responseStatus: "accepted" },
          { email: "guest@example.com", displayName: "New Guest" },
        ],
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
        recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;COUNT=178"],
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

  it("saves a reply alongside other edits without replacing the guest list", async () => {
    const { editor, api } = setup()
    const self = {
      name: "Herb",
      email: review.calendarId,
      self: true,
      response: "needsAction",
    } as const
    const invite = { ...review, attendees: [self, ...review.attendees!] }
    await editor.updateEvent(
      invite,
      {
        reminders: [],
        attendees: [{ ...self, response: "accepted" }, ...review.attendees!],
      },
      "this",
    )
    expect(api.patch).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events/review",
      {
        reminders: { useDefault: false, overrides: [] },
        attendeesOmitted: true,
        attendees: [{ email: review.calendarId, responseStatus: "accepted" }],
      },
      { sendUpdates: "all" },
    )
  })

  it("sends only my reply to Google without replacing the guest list", async () => {
    const { editor, api } = setup()
    await editor.respond(review, "declined")
    expect(api.patch).toHaveBeenCalledWith(
      "/calendars/herb%40example.com/events/review",
      {
        attendeesOmitted: true,
        attendees: [{ email: "herb@example.com", responseStatus: "declined" }],
      },
      { sendUpdates: "all" },
    )
  })
})

const at = (time: string) => new Date(`2026-12-02T${time}:00+01:00`)

const zoomConference = {
  conferenceSolution: {
    key: { type: "addOn" },
    name: "Zoom Meeting",
    iconUri:
      "https://lh3.googleusercontent.com/l8psb4_heKG3aNR4uPZ43AbOcVEwNtbJXc3y4vihUq_Z60QxNLU",
  },
  entryPoints: [{ entryPointType: "video", uri: "https://www.devresults.com/meet/herb" }],
}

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
            { email: "shane@example.com", responseStatus: "accepted" },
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
