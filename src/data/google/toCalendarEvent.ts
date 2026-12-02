import { fromDayKey } from "@/lib/dates"
import type { Attendee, CalendarEvent } from "../types"
import type { GoogleEvent, GoogleTime } from "./types"

/** Convert a Google event into the app's event; null for cancelled or malformed events. */
export function toCalendarEvent(
  /** The calendar it was read from. */
  calendarId: string,
  /** The Google event. */
  event: GoogleEvent,
): CalendarEvent | null {
  if (event.status === "cancelled" || !event.start || !event.end) return null
  const allDay = Boolean(event.start.date)
  return {
    id: event.id,
    calendarId,
    title: event.summary?.trim() || "(No title)",
    start: toDate(event.start),
    end: toDate(event.end),
    allDay,
    location: event.location,
    description: event.description ? toPlainText(event.description) : undefined,
    conferenceUrl: conferenceUrlOf(event),
    attendees: event.attendees?.map((guest): Attendee => ({
      name: guest.displayName ?? guest.email ?? "Guest",
      email: guest.email,
      response: guest.responseStatus ?? "needsAction",
      ...(guest.organizer && { organizer: true }),
      ...(guest.self && { self: true }),
    })),
    ...(event.transparency === "transparent" && { transparent: true }),
    ...(event.recurringEventId && { recurringEventId: event.recurringEventId }),
    ...(event.originalStartTime && { originalStart: toDate(event.originalStartTime) }),
  }
}

const toDate = (time: GoogleTime) => (time.date ? fromDayKey(time.date) : new Date(time.dateTime!))

/** Find a video call link: Meet, conference data, or a Zoom link in the location or notes. */
const conferenceUrlOf = (event: GoogleEvent) =>
  event.hangoutLink ??
  event.conferenceData?.entryPoints?.find(e => e.entryPointType === "video")?.uri ??
  `${event.location ?? ""} ${event.description ?? ""}`.match(ZOOM_LINK)?.[0]

/** Turn Google's HTML notes into plain text with paragraphs and `- ` bullets. */
const toPlainText = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<\/(p|div|ul|ol|h\d)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim()

const ZOOM_LINK = /https:\/\/[\w.-]*zoom\.us\/[^\s"<>]+/
