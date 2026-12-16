import type { CalendarEvent, EventDraft, Rsvp } from "@/data/types"
import { createContext } from "react"

/** Editing actions for views and the detail pane; the app owns the dialogs behind them. */
export const EditingContext = createContext<Editing>({
  canEdit: () => false,
  canRespond: () => false,
  create: () => {},
  edit: () => {},
  move: () => {},
  remove: () => {},
  respond: () => {},
})

/** Editing actions. */
export type Editing = {
  /** Whether Herb can change an event's calendar. */
  canEdit: (event: CalendarEvent) => boolean
  /** Open the editor for a new event, optionally with times already chosen. */
  create: (initial?: Partial<EventDraft>) => void
  /** Open the editor for an event. */
  edit: (event: CalendarEvent) => void
  /** Change an event's times directly, asking which occurrences if it repeats. */
  move: (event: CalendarEvent, changes: Pick<EventDraft, "start" | "end">) => void
  /** Delete an event after confirming. */
  remove: (event: CalendarEvent) => void
  /** Whether this copy is on one of Herb's writable calendars. */
  canRespond: (event: CalendarEvent) => boolean
  /** Reply to an invitation. */
  respond: (event: CalendarEvent, response: Rsvp) => void
}
