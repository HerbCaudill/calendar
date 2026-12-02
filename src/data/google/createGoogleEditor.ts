import { toDayKey } from "@/lib/dates"
import type { Attendee, CalendarEvent, EventDraft, RecurrenceScope, Reminder, Rsvp } from "../types"
import type { GoogleApi } from "./createGoogleApi"
import type { GoogleAttendee, GoogleEvent, GoogleTime } from "./types"

/**
 * Write to Google Calendar. Google has no "this and following" operation, so that scope ends
 * the series with UNTIL just before the chosen occurrence and, for a change, starts a new series
 * from it. Guests are always told about changes.
 */
export function createGoogleEditor(
  /** Google Calendar API client. */
  api: GoogleApi,
  /** The time zone recurring events repeat in. */
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const path = (calendarId: string, eventId?: string) =>
    `/calendars/${encodeURIComponent(calendarId)}/events${eventId ? `/${encodeURIComponent(eventId)}` : ""}`
  const time = (date: Date, allDay: boolean): GoogleTime =>
    allDay ? { date: toDayKey(date) } : { dateTime: date.toISOString(), timeZone }

  /** Turn changed fields into Google's shape. */
  const fields = (changes: Partial<EventDraft>, allDay: boolean): Partial<GoogleEvent> => ({
    ...(changes.title !== undefined && { summary: changes.title }),
    ...(changes.location !== undefined && { location: changes.location }),
    ...(Object.hasOwn(changes, "description") && {
      description: encodeDescription(changes.description ?? ""),
    }),
    ...(Object.hasOwn(changes, "reminders") && { reminders: googleReminders(changes.reminders) }),
    ...(changes.start && { start: time(changes.start, changes.allDay ?? allDay) }),
    ...(changes.end && { end: time(changes.end, changes.allDay ?? allDay) }),
  })

  const getSeries = (event: CalendarEvent) =>
    api.get<GoogleEvent>(path(event.calendarId, event.recurringEventId))

  /** End a series just before an occurrence; returns the series as it was. */
  const endSeriesBefore = async (event: CalendarEvent) => {
    const series = await getSeries(event)
    const cutoff = new Date((event.originalStart ?? event.start).getTime() - 1000)
    const recurrence = (series.recurrence ?? []).map(line =>
      line.startsWith("RRULE:") ? `${withoutLimit(line)};UNTIL=${untilStamp(cutoff)}` : line,
    )
    await api.patch(path(event.calendarId, series.id), { recurrence }, NOTIFY)
    return series
  }

  return {
    /** Create an event. */
    async createEvent(
      /** What to create. */
      draft: EventDraft,
    ) {
      const attendees = draft.attendees?.flatMap(guest =>
        guest.email ? [newAttendee(guest.email, guest.name)] : [],
      )
      const body = {
        summary: draft.title,
        ...(draft.location && { location: draft.location }),
        ...(draft.description && { description: encodeDescription(draft.description) }),
        reminders: googleReminders(draft.reminders),
        ...(attendees?.length && { attendees }),
        start: time(draft.start, draft.allDay),
        end: time(draft.end, draft.allDay),
      }
      return attendees?.length
        ? api.post<GoogleEvent>(path(draft.calendarId), body, NOTIFY)
        : api.post<GoogleEvent>(path(draft.calendarId), body)
    },

    /** Change an event, or part or all of its series. */
    async updateEvent(
      /** The occurrence as shown. */
      event: CalendarEvent,
      /** Fields to change. */
      changes: Partial<EventDraft>,
      /** Which occurrences. */
      scope: RecurrenceScope,
    ) {
      if (!event.recurringEventId || scope === "this") {
        const eventPath = path(event.calendarId, event.id)
        const body = fields(changes, event.allDay)
        if (changes.attendees) {
          const current = await api.get<GoogleEvent>(eventPath)
          body.attendees = updateAttendees(current, event.attendees, changes.attendees)
        }
        await api.patch(eventPath, body, NOTIFY)
        return
      }

      if (scope === "all") {
        // Move the series by however far this occurrence moved.
        const series = await getSeries(event)
        const shift = (changes.start ?? event.start).getTime() - event.start.getTime()
        const duration =
          (changes.end ?? event.end).getTime() - (changes.start ?? event.start).getTime()
        const seriesStart = new Date(
          new Date(series.start!.dateTime ?? series.start!.date!).getTime() + shift,
        )
        const moved = changes.start || changes.end
        await api.patch(
          path(event.calendarId, series.id),
          {
            ...fields({ ...changes, start: undefined, end: undefined }, event.allDay),
            ...(changes.attendees && {
              attendees: updateAttendees(series, event.attendees, changes.attendees),
            }),
            ...(moved && {
              start: time(seriesStart, event.allDay),
              end: time(new Date(seriesStart.getTime() + duration), event.allDay),
            }),
          },
          NOTIFY,
        )
        return
      }

      const series = await endSeriesBefore(event)
      const { id: _id, start: _start, end: _end, recurrence = [], ...copied } = series
      await api.post(
        path(event.calendarId),
        {
          ...pick(copied, COPIED_FIELDS),
          ...(changes.attendees && {
            attendees: updateAttendees(series, event.attendees, changes.attendees),
          }),
          recurrence: recurrence.map(line =>
            line.startsWith("RRULE:") ? withoutLimit(line) : line,
          ),
          ...fields(
            { ...changes, start: changes.start ?? event.start, end: changes.end ?? event.end },
            event.allDay,
          ),
        },
        NOTIFY,
      )
    },

    /** Delete an event, or part or all of its series. */
    async deleteEvent(
      /** The occurrence as shown. */
      event: CalendarEvent,
      /** Which occurrences. */
      scope: RecurrenceScope,
    ) {
      if (event.recurringEventId && scope === "following")
        return void (await endSeriesBefore(event))
      const id = event.recurringEventId && scope === "all" ? event.recurringEventId : event.id
      await api.delete(path(event.calendarId, id), NOTIFY)
    },

    /** Reply to an invitation. */
    async respond(
      /** The event. */
      event: CalendarEvent,
      /** Herb's answer. */
      response: Rsvp,
    ) {
      const current = await api.get<GoogleEvent>(path(event.calendarId, event.id))
      const attendees = (current.attendees ?? []).map(guest =>
        guest.self ? { ...guest, responseStatus: response } : guest,
      )
      await api.patch(path(event.calendarId, event.id), { attendees }, NOTIFY)
    },
  }
}

/** Escape Markdown for Google's HTML description field without losing the source. */
const encodeDescription = (description: string) =>
  description.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** Keep inheritance distinct from an explicitly empty notification list. */
const googleReminders = (overrides: Reminder[] | undefined) =>
  overrides === undefined ? { useDefault: true } : { useDefault: false, overrides }

/** Apply only the guest changes made in the editor to the current Google resource. */
function updateAttendees(
  /** The latest Google event or series. */
  current: GoogleEvent,
  /** The occurrence's guest list when the editor opened. */
  before: Attendee[] = [],
  /** The guest list when the editor saved. */
  after: Attendee[],
): GoogleAttendee[] {
  const original = new Set(before.map(guest => guest.email?.toLowerCase()))
  const retained = new Set(after.map(guest => guest.email?.toLowerCase()))
  const currentGuests = current.attendees ?? []
  const currentAddresses = new Set(currentGuests.map(guest => guest.email?.toLowerCase()))
  const additions = after.flatMap(({ email, name }) =>
    email && !original.has(email.toLowerCase()) && !currentAddresses.has(email.toLowerCase())
      ? [newAttendee(email, name)]
      : [],
  )
  return [
    ...currentGuests.filter(({ email, organizer, self }) => {
      const address = email?.toLowerCase()
      return organizer || self || !address || !original.has(address) || retained.has(address)
    }),
    ...additions,
  ]
}

/** Add a guest without setting an RSVP on their behalf. */
function newAttendee(
  /** The guest's address. */
  email: string,
  /** The guest's display name, or their address if none was supplied. */
  name: string,
): GoogleAttendee {
  return { email, ...(name.toLowerCase() !== email.toLowerCase() && { displayName: name }) }
}

/** Drop UNTIL and COUNT from an RRULE line. */
const withoutLimit = (rule: string) =>
  rule
    .split(";")
    .filter(part => !part.startsWith("UNTIL=") && !part.startsWith("COUNT="))
    .join(";")

/** Format a moment as an RRULE UNTIL value in UTC, such as `20261202T145959Z`. */
const untilStamp = (date: Date) =>
  date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "")

/** Keep only some keys of an object. */
const pick = <T extends object>(object: T, keys: readonly string[]) =>
  Object.fromEntries(Object.entries(object).filter(([key]) => keys.includes(key)))

/** Fields a new series copies from the one it splits off from. */
const COPIED_FIELDS = [
  "summary",
  "description",
  "location",
  "attendees",
  "conferenceData",
  "reminders",
  "colorId",
  "transparency",
  "visibility",
] as const

const NOTIFY = { sendUpdates: "all" }

/** Google writes. */
export type GoogleEditor = ReturnType<typeof createGoogleEditor>
