import type { Calendar, CalendarEvent, EventDraft } from "@/data/types"
import type { GuestLookup } from "@/hooks/useGuestSuggestions"
import { addDays, atHour, toDayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { useState, type FormEvent, type ReactNode } from "react"
import { buttonStyles } from "./buttonStyles"
import { eventFieldClass as field } from "./constants"
import { GuestPanel } from "./GuestPanel"
import { Modal } from "./Modal"
import { fromReminderRows, ReminderFields, toReminderRows } from "./ReminderFields"

/** Create or edit an event's details. */
export function EventEditor(
  /** Component props. */
  { event, initial, calendars, store, onSave, onClose }: Props,
) {
  const start = event?.start ?? initial.start
  const end = event?.end ?? initial.end
  const allDayAtStart = event?.allDay ?? initial.allDay ?? false
  const defaultCalendarId = calendars.find(calendar => calendar.primary)?.id ?? calendars[0]?.id
  const initialReminders = event?.reminders ?? initial.reminders
  const [form, setForm] = useState({
    title: event?.title ?? "",
    calendarId: event?.calendarId ?? initial.calendarId ?? defaultCalendarId ?? "",
    allDay: allDayAtStart,
    startDay: toDayKey(start),
    // All-day ends are exclusive; the form shows the last day.
    endDay: allDayAtStart ? addDays(toDayKey(end), -1) : toDayKey(end),
    startTime: timeOf(start),
    endTime: timeOf(end),
    reminders: initialReminders && toReminderRows(initialReminders),
    location: event?.location ?? "",
    description: event?.description ?? "",
    attendees: event?.attendees ?? initial.attendees ?? [],
  })
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm(previous => ({ ...previous, [key]: value }))
  const calendarId = calendars.some(calendar => calendar.id === form.calendarId)
    ? form.calendarId
    : (defaultCalendarId ?? "")

  const draft = (): EventDraft => {
    const startAt = form.allDay ? atHour(form.startDay, 0) : atTime(form.startDay, form.startTime)
    let endAt = form.allDay
      ? atHour(addDays(form.endDay, 1), 0)
      : atTime(form.startDay, form.endTime)
    // An end time before the start means the event runs past midnight.
    if (!form.allDay && endAt <= startAt) endAt = atTime(addDays(form.startDay, 1), form.endTime)
    return {
      calendarId,
      title: form.title.trim() || "(No title)",
      start: startAt,
      end: endAt,
      allDay: form.allDay,
      reminders: fromReminderRows(form.reminders),
      location: form.location.trim() || undefined,
      description: form.description.trim() ? form.description : undefined,
      attendees: form.attendees,
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (calendarId) onSave(draft())
  }

  return (
    <Modal
      title={event ? "Edit event" : "New event"}
      onClose={onClose}
      className="w-[680px] max-w-[calc(100%-1rem)]"
    >
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input
          autoFocus
          aria-label="Title"
          placeholder="Title"
          value={form.title}
          onChange={e => set("title", e.target.value)}
          className={cn(field, "text-[15px] font-medium")}
        />
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <Row label="Calendar">
              <select
                value={calendarId}
                onChange={e => set("calendarId", e.target.value)}
                disabled={Boolean(event) || calendars.length === 0}
                className={field}
              >
                {calendars.map(calendar => (
                  <option key={calendar.id} value={calendar.id}>
                    {calendar.name}
                  </option>
                ))}
              </select>
            </Row>
            {calendars.length === 0 && (
              <p className="text-xs text-stone-600">
                Show a writable calendar in the sidebar to save.
              </p>
            )}
            <label className="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={form.allDay}
                onChange={e => set("allDay", e.target.checked)}
                className="accent-stone-900"
              />
              All day
            </label>
            {form.allDay ? (
              <div className="grid grid-cols-2 gap-2">
                <Row label="From">
                  <input
                    type="date"
                    value={form.startDay}
                    onChange={e => set("startDay", e.target.value)}
                    className={field}
                  />
                </Row>
                <Row label="To">
                  <input
                    type="date"
                    value={form.endDay}
                    onChange={e => set("endDay", e.target.value)}
                    className={field}
                  />
                </Row>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_auto_auto]">
                <div className="max-sm:col-span-2">
                  <Row label="Date">
                    <input
                      type="date"
                      value={form.startDay}
                      onChange={e => set("startDay", e.target.value)}
                      className={field}
                    />
                  </Row>
                </div>
                <Row label="Start">
                  <input
                    type="time"
                    step={300}
                    value={form.startTime}
                    onChange={e => set("startTime", e.target.value)}
                    className={field}
                  />
                </Row>
                <Row label="End">
                  <input
                    type="time"
                    step={300}
                    value={form.endTime}
                    onChange={e => set("endTime", e.target.value)}
                    className={field}
                  />
                </Row>
              </div>
            )}
            <Row label="Location">
              <input
                value={form.location}
                onChange={e => set("location", e.target.value)}
                className={field}
              />
            </Row>
            <ReminderFields
              defaults={
                calendars.find(calendar => calendar.id === calendarId)?.defaultReminders ?? []
              }
              overrides={form.reminders}
              onChange={rows => set("reminders", rows)}
            />
            <Row label="Description">
              <textarea
                rows={3}
                placeholder="Markdown supported"
                value={form.description}
                onChange={e => set("description", e.target.value)}
                className={cn(field, "resize-y")}
              />
            </Row>
          </div>
          <GuestPanel
            attendees={form.attendees}
            store={store}
            onChange={attendees => set("attendees", attendees)}
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className={buttonStyles.quiet}>
            Cancel
          </button>
          <button type="submit" disabled={!calendarId} className={buttonStyles.primary}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** A labeled field. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-stone-500">
      {label}
      {children}
    </label>
  )
}

/** Format a moment as an `HH:MM` value for a time input. */
const timeOf = (date: Date) =>
  `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`

/** Combine a day and an `HH:MM` time. */
const atTime = (day: string, time: string) => {
  const [hours, minutes] = time.split(":").map(Number)
  return atHour(day, hours + minutes / 60)
}

type Props = {
  /** The event to edit; omitted for a new one. */
  event?: CalendarEvent
  /** Starting values for a new event. */
  initial: Partial<EventDraft> & { start: Date; end: Date }
  /** Calendars Herb can write to. */
  calendars: Calendar[]
  /** Guest history and contact search. */
  store: GuestLookup
  /** Save the draft. */
  onSave: (draft: EventDraft) => void
  /** Close without saving. */
  onClose: () => void
}
