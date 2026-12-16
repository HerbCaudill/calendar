import type { DayKey } from "@/lib/dates"

/** A Google calendar, either one of Herb's or another person's that he can see. */
export type Calendar = {
  /** Google's calendar ID. */
  id: string
  /** Display name. */
  name: string
  /** Hex color for dots and stripes. */
  color: string
  /** Whether Herb sees events or only free/busy times. */
  access: "events" | "freeBusy"
  /** Herb's own and subscribed calendars are listed; other people's appear through groups. */
  kind: "mine" | "person"
  /** Whether this is a holiday feed whose dates can overlap other feeds. */
  holidays?: boolean
  /** Whether Herb can add and change events. */
  writable?: boolean
  /** Whether this is the signed-in user's primary calendar. */
  primary?: boolean
  /** Notification settings inherited by events on the calendar. */
  defaultReminders?: Reminder[]
}

/** A user-defined synthetic calendar made of other people's calendars. */
export type Group = {
  /** Local ID. */
  id: string
  /** Display name, such as "Family". */
  name: string
  /** Hex color for dots and stripes. */
  color: string
  /** Member calendar IDs. */
  calendarIds: string[]
}

/** How a calendar or group appears: not at all, as a merged busy stripe, or as its events. */
export type DisplayMode = "hidden" | "busy" | "detailed"

/** A single, already-expanded calendar event. */
export type CalendarEvent = {
  /** Event ID, shared across attendees' calendars. */
  id: string
  /** Calendar-independent ID shared by all occurrences of a Google series. */
  iCalUID?: string
  /** The calendar it was read from. */
  calendarId: string
  /** Title. */
  title: string
  /** Start; local midnight for all-day events. */
  start: Date
  /** Exclusive end; local midnight of the following day for all-day events. */
  end: Date
  /** Whether the event covers whole days. */
  allDay: boolean
  /** Where it happens. */
  location?: string
  /** Description in Markdown. */
  description?: string
  /** Event-specific notifications. Undefined means the calendar's defaults apply. */
  reminders?: Reminder[]
  /** Calendar recurrence lines from the series, when loaded for editing. */
  recurrence?: string[]
  /** The time zone of the start, using an IANA zone identifier. */
  startTimeZone?: string
  /** The time zone of the end, using an IANA zone identifier. */
  endTimeZone?: string
  /** Video call link. */
  conferenceUrl?: string
  /** Guests and their responses. */
  attendees?: Attendee[]
  /** Whether the event leaves its time free, so it doesn't count as busy. */
  transparent?: boolean
  /** The recurring series this is an occurrence of. */
  recurringEventId?: string
  /** When this occurrence was scheduled in its series, before any change to it alone. */
  originalStart?: Date
  /** The series' first start, when loaded for editing. */
  seriesStart?: Date
}

/** A guest on an event. */
export type Attendee = {
  /** Display name. */
  name: string
  /** Email address, when known. */
  email?: string
  /** RSVP state. */
  response: "accepted" | "declined" | "tentative" | "needsAction"
  /** Whether this guest organized the event. */
  organizer?: boolean
  /** Whether this guest is Herb. */
  self?: boolean
}

/** A person who can be invited by email. */
export type Contact = {
  /** Display name, when supplied. */
  name?: string
  /** Invitation address. */
  email: string
}

/** Matches from an address book, with a message if either source is unavailable. */
export type ContactSearchResult = {
  /** Matching contacts. */
  contacts: Contact[]
  /** Why Google contact suggestions are incomplete or unavailable. */
  notice?: string
}

/** A span of time. */
export type Interval = {
  /** Start. */
  start: Date
  /** Exclusive end. */
  end: Date
}

/** The editable fields of an event. */
export type EventDraft = {
  /** Calendar to put it on. */
  calendarId: string
  /** Title. */
  title: string
  /** Start. */
  start: Date
  /** Exclusive end. */
  end: Date
  /** Whether it covers whole days. */
  allDay: boolean
  /** Link to join. Set to undefined explicitly in a patch to remove the attached meeting. */
  conferenceUrl?: string
  /** Where. */
  location?: string
  /** Description in Markdown. */
  description?: string
  /** Event-specific notifications. Undefined means the calendar's defaults apply. */
  reminders?: Reminder[]
  /** Guest list, with the original RSVP state for guests already invited. */
  attendees?: Attendee[]
  /** Calendar recurrence lines. An empty array removes the rule. */
  recurrence?: string[]
  /** The time zone of the start, using an IANA zone identifier. */
  startTimeZone?: string
  /** The time zone of the end, using an IANA zone identifier. */
  endTimeZone?: string
}

/** A notification before an event starts. */
export type Reminder = {
  /** How to send it. */
  method: "popup" | "email"
  /** Minutes before the start. */
  minutes: number
}

/** Which occurrences of a recurring event a change applies to. */
export type RecurrenceScope = "this" | "following" | "all"

/** An answer to an invitation. */
export type Rsvp = "accepted" | "tentative" | "declined"

/** A task from the tasks app, snoozed until a day. */
export type SnoozedTask = {
  /** Task ID in the tasks app. */
  id: string
  /** Title. */
  title: string
  /** The day it comes back. */
  day: DayKey
  /** The day it was snoozed, when the tasks app knows it. */
  snoozedOn?: DayKey
  /** Where to open it in the tasks app. */
  url?: string
  /** Whether it can be re-snoozed on its own; not for tasks in a project or repeating tasks. */
  movable: boolean
}

/** Where calendar data comes from: fixtures now, Google later. */
export type CalendarSource = {
  /** List every calendar Herb can see. */
  listCalendars(): Promise<Calendar[]>
  /** Save a personal calendar color and return the color to display. */
  setCalendarColor?(
    /** Calendar list entry to change. */
    id: string,
    /** New color as an opaque sRGB hex value. */
    color: string,
  ): Promise<string>
  /** List expanded events from all calendars with event access. */
  listEvents(
    /** The time span to read. */
    range: Interval,
  ): Promise<CalendarEvent[]>
  /** Read events from existing local caches for guest suggestions without syncing. */
  listGuestHistory?(): Promise<CalendarEvent[]>
  /** Search the contact book, or prepare its search cache if the query is empty. */
  searchContacts?(
    /** Name or email to match. */
    query: string,
    /** Cancels a lookup once the field moves on. */
    signal?: AbortSignal,
  ): Promise<ContactSearchResult>
  /** Load the latest event and any series fields that are missing from the expanded list. */
  readEventForEditing?(
    /** The selected event. */
    event: CalendarEvent,
  ): Promise<CalendarEvent>
  /** List busy times of calendars that share only free/busy, keyed by calendar ID. */
  listBusy(
    /** Calendars to ask about. */
    calendarIds: string[],
    /** The time span to read. */
    range: Interval,
  ): Promise<Record<string, Interval[]>>
  /** Create an event. */
  createEvent?(
    /** What to create. */
    draft: EventDraft,
  ): Promise<CalendarEvent>
  /** Change an event, or part or all of its series. */
  updateEvent?(
    /** The event as shown. */
    event: CalendarEvent,
    /** Fields to change; times move by the same amount across a series. */
    changes: Partial<EventDraft>,
    /** Which occurrences of a recurring event to change. */
    scope: RecurrenceScope,
  ): Promise<void>
  /** Delete an event, or part or all of its series. */
  deleteEvent?(
    /** The event as shown. */
    event: CalendarEvent,
    /** Which occurrences of a recurring event to delete. */
    scope: RecurrenceScope,
  ): Promise<void>
  /** Reply to an invitation. */
  respond?(
    /** The event. */
    event: CalendarEvent,
    /** Herb's answer. */
    response: Rsvp,
  ): Promise<void>
  /** Listen for changes found by background sync; returns an unsubscribe function. */
  subscribe?(
    /** Called after data changes. */
    listener: () => void,
  ): () => void
}

/** Where snoozed tasks come from. */
export type TaskSource = {
  /** List tasks snoozed until a day in the range. */
  listSnoozedTasks(
    /** First day. */
    start: DayKey,
    /** Last day, inclusive. */
    end: DayKey,
  ): Promise<SnoozedTask[]>
  /** Snooze a task until another day. */
  snoozeTask?(
    /** The task. */
    task: SnoozedTask,
    /** The new day. */
    day: DayKey,
  ): Promise<void>
}
