import type { Editing } from "@/components/EditingContext"
import { EventEditor } from "@/components/EventEditor"
import { Modal } from "@/components/Modal"
import { buttonStyles } from "@/components/buttonStyles"
import { ScopeDialog } from "@/components/ScopeDialog"
import { changedReply } from "@/data/changedReply"
import type { CalendarStore } from "@/data/createCalendarStore"
import { displayModeOf } from "@/data/displayModeOf"
import type { Calendar, CalendarEvent, EventDraft, RecurrenceScope, Reminder } from "@/data/types"
import { withReply } from "@/data/withReply"
import { atHour, type DayKey } from "@/lib/dates"
import { useMemo, useState } from "react"
import { useLeaveGuard } from "./useLeaveGuard"
import type { Settings } from "./useSettings"

/** Own the event editor and confirmation dialogs, and turn their results into store edits. */
export function useEventEditing(
  /** The store to edit. */
  store: CalendarStore,
  /** Every calendar. */
  calendars: Calendar[],
  /** Which calendars appear and show events or busy time. */
  { modes, calendarPins }: Pick<Settings, "modes" | "calendarPins">,
  /** The day a new event goes on unless times are given. */
  defaultDay: DayKey,
  /** The current time, for a new event's default start. */
  now: Date,
) {
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const writable = useMemo(() => calendars.filter(c => c.writable), [calendars])
  const destinations = writable.filter(
    calendar => calendarPins[calendar.id] !== false && displayModeOf(modes, calendar) !== "hidden",
  )
  const close = () => setDialog(null)
  // A change that waits on which occurrences it applies to is not saved yet.
  useLeaveGuard(dialog?.kind === "scope" && dialog.action !== "delete")

  /** Save changes, first asking which occurrences when the event repeats. */
  const change = (event: CalendarEvent, changes: Partial<EventDraft>) => {
    if (!Object.keys(changes).length) return
    if (!event.recurringEventId) return void store.updateEvent(event, changes, "this")
    const reply = changedReply(event.attendees, changes.attendees)
    setDialog({ kind: "scope", action: reply ? "reply" : "change", event, changes })
  }

  /** Fetch the recurring rule and other edit metadata without blocking the dialog. */
  const openEditor = (event: CalendarEvent) => {
    if (!store.readEventForEditing) {
      setDialog({ kind: "editor", event, initial: event })
      return
    }
    const loading: LoadingDialog = { kind: "loading", event }
    setDialog(loading)
    void store.readEventForEditing(event).then(
      loaded =>
        setDialog(current =>
          current === loading ? { kind: "editor", event: loaded, initial: loaded } : current,
        ),
      (error: unknown) =>
        setDialog(current =>
          current === loading
            ? {
                ...loading,
                error: error instanceof Error ? error.message : String(error),
              }
            : current,
        ),
    )
  }

  const editing: Editing = {
    canEdit: event => writable.some(c => c.id === event.calendarId),
    // Google marks the owner of each calendar copy as "self", even on someone else's calendar.
    canRespond: event => writable.some(c => c.id === event.calendarId && c.kind === "mine"),
    create: initial =>
      setDialog({ kind: "editor", initial: { ...defaultTimes(defaultDay, now), ...initial } }),
    edit: openEditor,
    move: change,
    remove: event => setDialog({ kind: "scope", action: "delete", event }),
    respond: (event, response) => {
      if (event.recurringEventId) change(event, { attendees: withReply(event.attendees, response) })
      else void store.respond(event, response)
    },
  }

  const confirmScope = (current: ScopeDialogState, scope: RecurrenceScope) => {
    close()
    if (current.action === "delete") void store.deleteEvent(current.event, scope)
    else void store.updateEvent(current.event, current.changes ?? {}, scope)
  }

  const dialogs =
    dialog?.kind === "editor" ? (
      <EventEditor
        store={store}
        event={dialog.event}
        initial={dialog.initial}
        calendars={
          dialog.event ? calendars.filter(c => c.id === dialog.event!.calendarId) : destinations
        }
        onClose={close}
        onSave={draft => {
          close()
          if (!dialog.event) void store.createEvent(draft)
          else change(dialog.event, changedFields(dialog.event, draft))
        }}
      />
    ) : dialog?.kind === "scope" ? (
      <ScopeDialog
        action={dialog.action}
        eventTitle={dialog.event.title}
        recurring={Boolean(dialog.event.recurringEventId)}
        allowThis={!dialog.changes?.recurrence}
        allowFollowing={
          dialog.action !== "reply" &&
          (!dialog.event.seriesStart ||
            (dialog.event.originalStart ?? dialog.event.start) > dialog.event.seriesStart)
        }
        onClose={close}
        onConfirm={scope => confirmScope(dialog, scope)}
      />
    ) : dialog?.kind === "loading" ? (
      <Modal title="Edit event" onClose={close} className="w-[420px]">
        <p role={dialog.error ? "alert" : "status"} className="text-[13px] text-stone-600">
          {dialog.error ?? "Loading event…"}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonStyles.quiet} onClick={close}>
            Cancel
          </button>
          {dialog.error && (
            <button
              type="button"
              className={buttonStyles.primary}
              onClick={() => openEditor(dialog.event)}
            >
              Try again
            </button>
          )}
        </div>
      </Modal>
    ) : null

  return { editing, dialogs }
}

/** A new event starts at the next whole hour today, or 9:00 on another day, for an hour. */
const defaultTimes = (day: DayKey, now: Date) => {
  const isToday = atHour(day, 0).toDateString() === now.toDateString()
  const hour = isToday ? Math.min(23, now.getHours() + 1) : 9
  return { start: atHour(day, hour), end: atHour(day, hour + 1), allDay: false }
}

/** Keep only the fields the editor changed, so a series edit doesn't overwrite the rest. */
const changedFields = (event: CalendarEvent, draft: EventDraft): Partial<EventDraft> => {
  const changes: Partial<EventDraft> = {}
  if (draft.title !== event.title) changes.title = draft.title
  if (draft.allDay !== event.allDay) changes.allDay = draft.allDay
  if (draft.start.getTime() !== event.start.getTime()) changes.start = draft.start
  if (draft.end.getTime() !== event.end.getTime()) changes.end = draft.end
  if (draft.conferenceUrl !== event.conferenceUrl) changes.conferenceUrl = draft.conferenceUrl
  if (draft.location !== event.location) changes.location = draft.location
  if (draft.description !== event.description) changes.description = draft.description
  if (!sameReminders(draft.reminders, event.reminders)) changes.reminders = draft.reminders
  const before = event.attendees ?? []
  const after = draft.attendees ?? []
  if (
    before.length !== after.length ||
    before.some(
      (guest, index) =>
        guest.email !== after[index].email || guest.response !== after[index].response,
    )
  )
    changes.attendees = after
  if ((draft.recurrence ?? []).join("\n") !== (event.recurrence ?? []).join("\n"))
    changes.recurrence = draft.recurrence ?? []
  if (draft.startTimeZone !== event.startTimeZone && draft.startTimeZone)
    changes.startTimeZone = draft.startTimeZone
  if (draft.endTimeZone !== event.endTimeZone && draft.endTimeZone)
    changes.endTimeZone = draft.endTimeZone
  // Moving one end of an event that repeats moves both, so send the pair together.
  if (changes.start || changes.end) Object.assign(changes, { start: draft.start, end: draft.end })
  return changes
}

/** Compare inherited defaults or each event-specific notification. */
const sameReminders = (a: Reminder[] | undefined, b: Reminder[] | undefined) =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    a.length === b.length &&
    a.every((row, i) => row.method === b[i].method && row.minutes === b[i].minutes))

type LoadingDialog = {
  /** Which dialog. */
  kind: "loading"
  /** Selected event to load or retry. */
  event: CalendarEvent
  /** The reason the event could not be loaded. */
  error?: string
}

/** A confirmation of a change or deletion. */
type ScopeDialogState = {
  /** Which dialog. */
  kind: "scope"
  /** What's being confirmed. */
  action: "change" | "reply" | "delete"
  /** The event. */
  event: CalendarEvent
  /** Changes to save, including any reply. */
  changes?: Partial<EventDraft>
}

/** The open dialog. */
type Dialog =
  | {
      /** Which dialog. */
      kind: "editor"
      /** The event being edited, if not new. */
      event?: CalendarEvent
      /** Starting values. */
      initial: Partial<EventDraft> & { start: Date; end: Date }
    }
  | ScopeDialogState
  | LoadingDialog
