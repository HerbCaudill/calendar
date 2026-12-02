import { toDayKey } from "@/lib/dates"
import { recurrence } from "../recurrence"
import { retimeSeries } from "../retimeSeries"
import type { Attendee, CalendarEvent, EventDraft, RecurrenceScope, Reminder, Rsvp } from "../types"
import type { GoogleApi } from "./createGoogleApi"
import { toCalendarEvent } from "./toCalendarEvent"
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
  const time = (date: Date, allDay: boolean, zone: string | undefined): GoogleTime =>
    allDay ? { date: toDayKey(date) } : { dateTime: date.toISOString(), timeZone: zone ?? timeZone }

  /** Turn changed fields into Google's shape. */
  const fields = (changes: Partial<EventDraft>, event: CalendarEvent): Partial<GoogleEvent> => ({
    ...(changes.title !== undefined && { summary: changes.title }),
    ...(changes.location !== undefined && { location: changes.location }),
    ...(Object.hasOwn(changes, "description") && {
      description: encodeDescription(changes.description ?? ""),
    }),
    ...(Object.hasOwn(changes, "reminders") && { reminders: googleReminders(changes.reminders) }),
    ...(changes.recurrence && { recurrence: changes.recurrence }),
    ...((changes.start ||
      changes.startTimeZone ||
      changes.allDay !== undefined ||
      changes.recurrence?.length) && {
      start: time(
        changes.start ?? event.start,
        changes.allDay ?? event.allDay,
        changes.startTimeZone ?? event.startTimeZone,
      ),
    }),
    ...((changes.end ||
      changes.endTimeZone ||
      changes.allDay !== undefined ||
      changes.recurrence?.length) && {
      end: time(
        changes.end ?? event.end,
        changes.allDay ?? event.allDay,
        changes.endTimeZone ?? event.endTimeZone ?? event.startTimeZone,
      ),
    }),
  })

  const getSeries = (event: CalendarEvent) =>
    api.get<GoogleEvent>(path(event.calendarId, event.recurringEventId))

  /** Shorten an already loaded series. */
  const shorten = (series: CalendarEvent, splitAt: Date) =>
    api.patch(
      path(series.calendarId, series.id),
      { recurrence: recurrence.before(series, splitAt) },
      NOTIFY,
    )

  return {
    /** Load current edit fields and merge the rule from the recurring master. */
    async readEventForEditing(
      /** The occurrence selected in the calendar. */
      event: CalendarEvent,
    ): Promise<CalendarEvent> {
      const current = toCalendarEvent(
        event.calendarId,
        await api.get<GoogleEvent>(path(event.calendarId, event.id)),
      )
      if (!current) throw new Error("This event is no longer available.")
      if (!current.recurringEventId) return current
      const series = toCalendarEvent(event.calendarId, await getSeries(current))
      if (!series) throw new Error("The recurring event could not be loaded.")
      return {
        ...current,
        recurrence: series.recurrence,
        startTimeZone: current.startTimeZone ?? series.startTimeZone,
        endTimeZone: current.endTimeZone ?? series.endTimeZone,
        seriesStart: series.start,
      }
    },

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
        ...(draft.recurrence?.length && { recurrence: draft.recurrence }),
        start: time(draft.start, draft.allDay, draft.startTimeZone),
        end: time(draft.end, draft.allDay, draft.endTimeZone ?? draft.startTimeZone),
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
      const occurrencePath = path(event.calendarId, event.id)
      const attendeeChanges = (current: GoogleEvent) =>
        changes.attendees && {
          attendees: updateAttendees(current, event.attendees, changes.attendees),
        }
      const patchOccurrence = async (target: CalendarEvent) => {
        const body = fields(changes, target)
        if (changes.attendees)
          Object.assign(body, attendeeChanges(await api.get<GoogleEvent>(occurrencePath)))
        await api.patch(occurrencePath, body, NOTIFY)
      }
      if (!event.recurringEventId) return patchOccurrence(event)

      if (scope === "this" && changes.recurrence)
        throw new Error(
          "Choose this and following events or all events to change how a series repeats.",
        )

      const moves =
        changes.start ||
        changes.end ||
        changes.startTimeZone ||
        changes.endTimeZone ||
        changes.allDay !== undefined
      if (scope === "this" && (!moves || event.startTimeZone)) return patchOccurrence(event)

      const original = await getSeries(event)
      const series = toCalendarEvent(event.calendarId, original)
      if (!series) throw new Error("The recurring event could not be loaded.")
      const occurrence = {
        ...event,
        startTimeZone: event.startTimeZone ?? series.startTimeZone,
        endTimeZone: event.endTimeZone ?? series.endTimeZone,
      }
      if (scope === "this") return patchOccurrence(occurrence)

      const splitAt = event.originalStart ?? event.start
      if (scope === "all" || splitAt <= series.start) {
        const updated = moves
          ? { ...changes, ...retimeSeries(series, occurrence, changes, timeZone) }
          : changes
        await api.patch(
          path(series.calendarId, series.id),
          { ...fields(updated, series), ...attendeeChanges(original) },
          NOTIFY,
        )
        return
      }

      const continued = changes.recurrence ?? recurrence.continuing(series, splitAt)
      const created = await api.post<GoogleEvent>(
        path(event.calendarId),
        {
          ...pick(original, COPIED_FIELDS),
          ...attendeeChanges(original),
          ...(continued.length && { recurrence: continued }),
          ...fields(
            {
              ...changes,
              recurrence: undefined,
              start: changes.start ?? event.start,
              end: changes.end ?? event.end,
            },
            occurrence,
          ),
        },
        NOTIFY,
      )
      try {
        await shorten(series, splitAt)
      } catch (error) {
        await api.delete(path(event.calendarId, created.id), NOTIFY)
        throw error
      }
    },

    /** Delete an event, or part or all of its series. */
    async deleteEvent(
      /** The occurrence as shown. */
      event: CalendarEvent,
      /** Which occurrences. */
      scope: RecurrenceScope,
    ) {
      if (event.recurringEventId && scope === "following") {
        const series = toCalendarEvent(event.calendarId, await getSeries(event))
        if (!series) throw new Error("The recurring event could not be loaded.")
        const splitAt = event.originalStart ?? event.start
        if (splitAt > series.start) return void (await shorten(series, splitAt))
        await api.delete(path(series.calendarId, series.id), NOTIFY)
        return
      }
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
