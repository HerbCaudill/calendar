import type { Reminder } from "../types"

/* The parts of the Google Calendar API v3 resources this app reads. */

/** A calendarList entry. */
export type GoogleCalendarListEntry = {
  /** Calendar ID; an email address for people's calendars. */
  id: string
  /** The calendar's own title. */
  summary: string
  /** Herb's own name for it. */
  summaryOverride?: string
  /** Hex color Herb chose in Google Calendar. */
  backgroundColor?: string
  /** Whether this is Herb's main calendar. */
  primary?: boolean
  /** Calendar-level reminders for the signed-in user. */
  defaultReminders?: Reminder[]
  /** Herb's access. */
  accessRole: "freeBusyReader" | "reader" | "writer" | "owner"
}

/** An event, as returned with `singleEvents=true`. */
export type GoogleEvent = {
  /** Event ID, shared by everyone's copy of the event. */
  id: string
  /** Calendar-independent ID shared by all occurrences of a series. */
  iCalUID?: string
  /** Deleted events come back from incremental sync as cancelled. */
  status?: "confirmed" | "tentative" | "cancelled"
  /** Title. */
  summary?: string
  /** Where. */
  location?: string
  /** Notes, often HTML. */
  description?: string
  /** Inherited defaults or an event's own reminder overrides. */
  reminders?: { useDefault: boolean; overrides?: Reminder[] }
  /** Start: `date` for all-day events, `dateTime` otherwise. */
  start?: GoogleTime
  /** Exclusive end. */
  end?: GoogleTime
  /** Google Meet link. */
  hangoutLink?: string
  /** Conference details from Zoom and other add-ons. */
  conferenceData?: {
    /** Provider details shown in Google Calendar. */
    conferenceSolution?: { key: { type: string }; name: string; iconUri: string }
    /** Ways guests can join a meeting. */
    entryPoints?: { entryPointType: string; uri: string }[]
  } | null
  /** Guests. */
  attendees?: GoogleAttendee[]
  /** `transparent` events don't block time. */
  transparency?: "opaque" | "transparent"
  /** The series this occurrence belongs to. */
  recurringEventId?: string
  /** When this occurrence was scheduled in its series, before any change to it. */
  originalStartTime?: GoogleTime
  /** RRULE, EXDATE and similar lines, on a series. */
  recurrence?: string[]
}

/** One guest on a Google event. */
export type GoogleAttendee = {
  /** Guest's email. */
  email?: string
  /** Guest's name. */
  displayName?: string
  /** RSVP state. */
  responseStatus?: "needsAction" | "declined" | "tentative" | "accepted"
  /** Whether this guest organized the event. */
  organizer?: boolean
  /** Whether this guest is the calendar's owner. */
  self?: boolean
}

/** A start or end time. */
export type GoogleTime = {
  /** `YYYY-MM-DD` for all-day events. */
  date?: string
  /** RFC 3339 time for timed events. */
  dateTime?: string
  /** IANA time zone, which recurring events need. */
  timeZone?: string
}

/** One page of an events list. */
export type GoogleEventPage = {
  /** Events on this page. */
  items: GoogleEvent[]
  /** The next page, if any. */
  nextPageToken?: string
  /** On the last page: the token for the next incremental sync. */
  nextSyncToken?: string
}

/** A freeBusy query response. */
export type GoogleFreeBusy = {
  /** Busy times by calendar ID. */
  calendars: Record<string, { busy?: { start: string; end: string }[] }>
}
