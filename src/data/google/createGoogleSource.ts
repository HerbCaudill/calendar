import { contrastingTextColor } from "@/lib/contrastingTextColor"
import { nearestCalendarColor } from "@/lib/nearestCalendarColor"
import type { Calendar, CalendarEvent, CalendarSource, Interval } from "../types"
import type { GoogleApi } from "./createGoogleApi"
import { createGoogleEditor } from "./createGoogleEditor"
import { GoogleApiError } from "./GoogleApiError"
import { toCalendarEvent } from "./toCalendarEvent"
import type { GoogleCalendarListEntry, GoogleEventPage, GoogleFreeBusy } from "./types"

/**
 * Read Google Calendar through a local cache. Each calendar with event access is synced once in
 * full, then kept current with incremental sync tokens; views read from the cache, so they work
 * offline and don't wait for the network after the first load.
 */
export function createGoogleSource(
  /** Dependencies. */
  { api, cache, now = () => new Date() }: Options,
): GoogleSource {
  let calendars: Calendar[] = []
  let calendarChanges = Promise.resolve()
  const synced = new Map<string, Promise<SyncedCalendar>>()
  const listeners = new Set<() => void>()
  const editor = createGoogleEditor(api)

  /** Read every event in the sync window, page by page, and remember the sync token. */
  const fullSync = async (calendarId: string): Promise<SyncedCalendar> => {
    const events = new Map<string, CalendarEvent>()
    const syncToken = await readPages(
      calendarId,
      { timeMin: monthsFrom(now(), -12), timeMax: monthsFrom(now(), 24) },
      events,
    )
    const calendar = { events, syncToken }
    await cache.set(eventsKey(calendarId), calendar)
    return calendar
  }

  /** Apply changes since the last sync, starting over if Google has expired the token. */
  const incrementalSync = async (calendarId: string, calendar: SyncedCalendar) => {
    const events = new Map(calendar.events)
    try {
      const syncToken = await readPages(calendarId, { syncToken: calendar.syncToken }, events)
      const next = { events, syncToken }
      await cache.set(eventsKey(calendarId), next)
      return next
    } catch (error) {
      if (error instanceof GoogleApiError && error.status === 410) return fullSync(calendarId)
      throw error
    }
  }

  /** Read every page of an events list into a map, applying deletions; returns the next sync token. */
  const readPages = async (
    calendarId: string,
    params: Record<string, string>,
    events: Map<string, CalendarEvent>,
  ) => {
    let pageToken: string | undefined
    for (;;) {
      const page = await api.get<GoogleEventPage>(
        `/calendars/${encodeURIComponent(calendarId)}/events`,
        {
          ...params,
          singleEvents: true,
          maxResults: 2500,
          pageToken,
        },
      )
      for (const item of page.items) {
        const event = toCalendarEvent(calendarId, item)
        if (event) events.set(event.id, event)
        else events.delete(item.id)
      }
      if (!page.nextPageToken) return page.nextSyncToken ?? ""
      pageToken = page.nextPageToken
    }
  }

  /** Get a calendar's events, from the cache if possible, syncing in full the first time. */
  const ensureSynced = (calendarId: string) => {
    let calendar = synced.get(calendarId)
    if (!calendar) {
      calendar = cache
        .get<SyncedCalendar>(eventsKey(calendarId))
        .then(cached => cached ?? fullSync(calendarId))
      // Let a failed first sync be retried.
      calendar.catch(() => synced.delete(calendarId))
      synced.set(calendarId, calendar)
    }
    return calendar
  }

  const eventCalendars = () => calendars.filter(c => c.access === "events")

  /** Pull one calendar's changes into the cache. */
  const syncCalendar = async (calendarId: string) => {
    const calendar = await ensureSynced(calendarId)
    const next = incrementalSync(calendarId, calendar)
    synced.set(calendarId, next)
    await next
  }

  /** Serialize calendar list changes so a background refresh cannot overwrite a saved color. */
  const changeCalendars = <T>(change: () => Promise<T>) => {
    const result = calendarChanges.then(change)
    calendarChanges = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }

  /** Fetch the calendar list from Google and cache it. */
  const refreshCalendars = () =>
    changeCalendars(async () => {
      calendars = (await listAllCalendars(api)).map(toCalendar)
      await cache.set(CALENDARS_KEY, calendars)
      return calendars
    })

  /** Read calendars from memory or the cache, then map their colors for display. */
  const listCalendars = async () => {
    if (!calendars.length) {
      const cached = await cache.get<Calendar[]>(CALENDARS_KEY)
      if (!calendars.length) calendars = cached ?? (await refreshCalendars())
    }
    return calendars.map(calendar => ({
      ...calendar,
      color: nearestCalendarColor(calendar.color),
      ...(calendar.id.endsWith("#holiday@group.v.calendar.google.com") && { holidays: true }),
    }))
  }

  /** Write, then pull the result back so the cache matches Google. */
  const writeThenSync = async (calendarId: string, write: () => Promise<unknown>) => {
    await write()
    await syncCalendar(calendarId)
  }

  return {
    listCalendars,

    async setCalendarColor(id, color) {
      await listCalendars()
      return changeCalendars(async () => {
        const entry = await api.patch<GoogleCalendarListEntry>(
          `/users/me/calendarList/${encodeURIComponent(id)}`,
          {
            backgroundColor: color,
            foregroundColor: contrastingTextColor(color) === "#fff" ? "#ffffff" : "#000000",
          },
          { colorRgbFormat: true },
        )
        const saved = entry.backgroundColor ?? color
        calendars = calendars.map(calendar =>
          calendar.id === id ? { ...calendar, color: saved } : calendar,
        )
        // Google has saved the color even if this device cannot update its cache.
        await cache.set(CALENDARS_KEY, calendars).catch(() => undefined)
        return nearestCalendarColor(saved)
      })
    },

    async listEvents({ start, end }) {
      const all = await Promise.all(eventCalendars().map(c => ensureSynced(c.id)))
      return all.flatMap(({ events }) =>
        [...events.values()].filter(event => event.start < end && event.end > start),
      )
    },

    async listGuestHistory() {
      const cached = await Promise.all(
        eventCalendars()
          .filter(calendar => calendar.kind === "mine")
          .map(calendar => cache.get<SyncedCalendar>(eventsKey(calendar.id))),
      )
      return cached.flatMap(calendar => (calendar ? [...calendar.events.values()] : []))
    },

    async listBusy(calendarIds, { start, end }) {
      const response = await api.post<GoogleFreeBusy>("/freeBusy", {
        timeMin: start.toISOString(),
        timeMax: end.toISOString(),
        items: calendarIds.map(id => ({ id })),
      })
      return Object.fromEntries(
        calendarIds.map(id => [
          id,
          (response.calendars[id]?.busy ?? []).map((busy): Interval => ({
            start: new Date(busy.start),
            end: new Date(busy.end),
          })),
        ]),
      )
    },

    async createEvent(draft) {
      const created = await editor.createEvent(draft)
      await syncCalendar(draft.calendarId)
      return toCalendarEvent(draft.calendarId, created) ?? { id: created.id, ...draft }
    },

    readEventForEditing: editor.readEventForEditing,

    updateEvent: (event, changes, scope) =>
      writeThenSync(event.calendarId, () => editor.updateEvent(event, changes, scope)),

    deleteEvent: (event, scope) =>
      writeThenSync(event.calendarId, () => editor.deleteEvent(event, scope)),

    respond: (event, response) =>
      writeThenSync(event.calendarId, () => editor.respond(event, response)),

    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },

    async sync() {
      await refreshCalendars()
      await Promise.all(eventCalendars().map(({ id }) => syncCalendar(id)))
      for (const listener of listeners) listener()
    },
  }
}

/** Read every page of Herb's calendar list. */
const listAllCalendars = async (api: GoogleApi) => {
  const entries: GoogleCalendarListEntry[] = []
  let pageToken: string | undefined
  do {
    const page = await api.get<{ items: GoogleCalendarListEntry[]; nextPageToken?: string }>(
      "/users/me/calendarList",
      { pageToken },
    )
    entries.push(...page.items)
    pageToken = page.nextPageToken
  } while (pageToken)
  return entries
}

/** Convert a calendar list entry: a calendar whose ID is a person's email address, other than Herb's primary one, is someone else's. */
const toCalendar = (entry: GoogleCalendarListEntry): Calendar => {
  // Secondary, shared and holiday calendars have IDs like c_…@group.calendar.google.com.
  const isPersonal = EMAIL.test(entry.id) && !entry.id.endsWith("calendar.google.com")
  const person = isPersonal && !entry.primary
  const name =
    entry.summaryOverride ??
    (EMAIL.test(entry.summary) ? nameFromEmail(entry.summary) : entry.summary)
  return {
    id: entry.id,
    name,
    color: entry.backgroundColor ?? "#78716c",
    access: entry.accessRole === "freeBusyReader" ? "freeBusy" : "events",
    kind: person ? "person" : "mine",
    writable: entry.accessRole === "owner" || entry.accessRole === "writer",
    ...(entry.primary && { primary: true }),
    ...(entry.defaultReminders && { defaultReminders: entry.defaultReminders }),
  }
}

/** Turn `leslie.sage@example.com` into "Leslie". */
const nameFromEmail = (email: string) => {
  const first = email.split("@")[0].split(/[._-]/)[0]
  return first.charAt(0).toUpperCase() + first.slice(1)
}

/** Move a date by whole months, as an RFC 3339 string. */
const monthsFrom = (date: Date, months: number) =>
  new Date(date.getFullYear(), date.getMonth() + months, date.getDate()).toISOString()

const eventsKey = (calendarId: string) => `events:${calendarId}`

const CALENDARS_KEY = "calendars"
const EMAIL = /^[^@\s#]+@[^@\s]+\.[a-z]+$/i

/** A key–value store, such as IndexedDB through idb-keyval. */
export type Cache = {
  /** Read a value. */
  get<T>(key: string): Promise<T | undefined>
  /** Write a value. */
  set(key: string, value: unknown): Promise<void>
}

/** A calendar's cached events and where incremental sync picks up. */
type SyncedCalendar = {
  /** Events by ID. */
  events: Map<string, CalendarEvent>
  /** Google's token for the next incremental sync. */
  syncToken: string
}

/** A calendar source backed by Google, with background sync. */
export type GoogleSource = CalendarSource & {
  /** Fetch changes since the last sync and notify subscribers. */
  sync(): Promise<void>
}

type Options = {
  /** Google Calendar API client. */
  api: GoogleApi
  /** Local persistent cache. */
  cache: Cache
  /** The current time; the sync window is a year back and two years ahead. */
  now?: () => Date
}
