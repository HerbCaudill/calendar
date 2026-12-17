import { PERSONAL_ZOOM_URL } from "@/data/constants"
import type { Calendar, CalendarEvent, EventDraft } from "@/data/types"
import { withReply } from "@/data/withReply"
import { useEditing } from "@/hooks/useEditing"
import { useLeaveGuard } from "@/hooks/useLeaveGuard"
import type { GuestLookup } from "@/hooks/useGuestSuggestions"
import { addDays, daysBetween, fromDayKey, toDayKey } from "@/lib/dates"
import { localTimeZone } from "@/lib/dates/localTimeZone"
import { zonedDateTime } from "@/lib/dates/zonedDateTime"
import { Temporal } from "temporal-polyfill"
import { cn } from "@/lib/utils"
import { IconVideo, IconX } from "@tabler/icons-react"
import { useState, type FormEvent, type ReactNode } from "react"
import { buttonStyles } from "./buttonStyles"
import { ConferenceLink } from "./ConferenceLink"
import { eventFieldClass as field } from "./constants"
import { GuestPanel } from "./GuestPanel"
import { InvitationReply } from "./InvitationReply"
import { Modal } from "./Modal"
import { ReminderFields } from "./ReminderFields"
import { reminderRows } from "./reminderRows"
import { RepeatFields } from "./RepeatFields"
import { repeatForm } from "./repeatForm"
import { TimeZoneFields } from "./TimeZoneFields"

/** Create or edit an event's details. */
export function EventEditor(
  /** Component props. */
  { event, initial, calendars, store, onSave, onClose }: Props,
) {
  const editing = useEditing()
  const original = event ?? initial
  const allDayAtStart = original.allDay ?? false
  const startZone = original.startTimeZone ?? localTimeZone()
  const endZone = original.endTimeZone ?? startZone
  const defaultCalendarId = calendars.find(calendar => calendar.primary)?.id ?? calendars[0]?.id
  const initialTimes = {
    start: fieldsFor(original.start, startZone, allDayAtStart, false),
    end: fieldsFor(original.end, endZone, allDayAtStart, true),
  }
  const [unchanged] = useState(() => ({
    title: original.title ?? "",
    calendarId: original.calendarId ?? defaultCalendarId ?? "",
    allDay: allDayAtStart,
    startDay: initialTimes.start.day,
    endDay: initialTimes.end.day,
    startTime: initialTimes.start.time,
    endTime: initialTimes.end.time,
    startZone,
    endZone,
    attendees: original.attendees ?? [],
    repeat: repeatForm.read(original.recurrence, initialTimes.start.day, startZone),
    reminders: original.reminders && reminderRows.fromReminders(original.reminders),
    conferenceUrl: original.conferenceUrl,
    location: original.location ?? "",
    description: original.description ?? "",
  }))
  const [form, setForm] = useState(unchanged)
  useLeaveGuard(JSON.stringify(form) !== JSON.stringify(unchanged))
  const [error, setError] = useState("")
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm(previous => ({ ...previous, [key]: value }))
  const calendarId = calendars.some(calendar => calendar.id === form.calendarId)
    ? form.calendarId
    : (defaultCalendarId ?? "")
  const personalZoom = form.conferenceUrl === PERSONAL_ZOOM_URL

  /** Keep the existing date span when the start date moves. */
  const setStartDay = (day: string) => {
    if (!day) return
    setForm(previous => ({
      ...previous,
      startDay: day,
      endDay: previous.endDay ? addDays(previous.endDay, daysBetween(previous.startDay, day)) : day,
    }))
  }

  /** Convert between an all-day date range and a timed range with the same displayed days. */
  const setAllDay = (allDay: boolean) => {
    setForm(previous => ({
      ...previous,
      allDay,
      endDay: previous.endDay < previous.startDay ? previous.startDay : previous.endDay,
      ...(allDay || !allDayAtStart ? {} : { startTime: "09:00", endTime: "10:00" }),
    }))
  }

  const timeFor = (edge: "start" | "end") => {
    const day = edge === "start" ? form.startDay : form.endDay
    const time = edge === "start" ? form.startTime : form.endTime
    const zone = edge === "start" ? form.startZone : form.endZone
    const previous = initialTimes[edge]
    if (
      form.allDay === allDayAtStart &&
      day === previous.day &&
      time === previous.time &&
      zone === (edge === "start" ? startZone : endZone)
    )
      return original[edge]
    if (form.allDay) return fromDayKey(edge === "start" ? day : addDays(day, 1))
    return new Date(
      Temporal.PlainDateTime.from(`${day}T${time}`).toZonedDateTime(zone).epochMilliseconds,
    )
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!calendarId) return
    const start = timeFor("start")
    const end = timeFor("end")
    if (end <= start) {
      setError("End must be after start.")
      return
    }
    const recurrence = repeatForm.write(form.repeat, form.startDay, form.startZone, form.allDay)
    onSave({
      calendarId,
      title: form.title.trim() || "(No title)",
      start,
      end,
      allDay: form.allDay,
      recurrence,
      attendees: form.attendees,
      startTimeZone: form.allDay
        ? undefined
        : !event || form.startZone !== startZone || allDayAtStart
          ? form.startZone
          : event.startTimeZone,
      endTimeZone: form.allDay
        ? undefined
        : !event || form.endZone !== endZone || allDayAtStart
          ? form.endZone
          : event.endTimeZone,
      reminders: reminderRows.toReminders(form.reminders),
      conferenceUrl: form.conferenceUrl,
      location: form.location.trim() || undefined,
      description: form.description.trim() ? form.description : undefined,
    })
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
        {event && editing.canRespond(event) && (
          <InvitationReply
            attendees={form.attendees}
            onReply={response => set("attendees", withReply(form.attendees, response))}
          />
        )}
        <div className="flex flex-col gap-3 sm:max-w-[480px]">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <Row label={form.allDay ? "From" : "Start date"}>
                <input
                  type="date"
                  required
                  value={form.startDay}
                  onChange={e => setStartDay(e.target.value)}
                  className={field}
                />
              </Row>
              {!form.allDay && (
                <Row label="Start">
                  <input
                    type="time"
                    required
                    value={form.startTime}
                    onChange={e => set("startTime", e.target.value)}
                    className={field}
                  />
                </Row>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <Row label={form.allDay ? "To" : "End date"}>
                <input
                  type="date"
                  required
                  value={form.endDay}
                  min={form.allDay ? form.startDay : undefined}
                  onChange={e => set("endDay", e.target.value)}
                  className={field}
                />
              </Row>
              {!form.allDay && (
                <Row label="End">
                  <input
                    type="time"
                    required
                    value={form.endTime}
                    onChange={e => set("endTime", e.target.value)}
                    className={field}
                  />
                </Row>
              )}
            </div>
          </div>
          {error && (
            <p role="alert" className="text-xs text-red-700">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={form.allDay}
                onChange={e => setAllDay(e.target.checked)}
                className="accent-stone-900"
              />
              All day
            </label>
            {!form.allDay && (
              <TimeZoneFields
                start={form.startZone}
                end={form.endZone}
                onChange={(startZone, endZone) =>
                  setForm(previous => ({ ...previous, startZone, endZone }))
                }
              />
            )}
          </div>
          <RepeatFields
            day={form.startDay}
            repeat={form.repeat}
            onChange={repeat => set("repeat", repeat)}
          />
        </div>
        <hr className="border-stone-200" />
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
            <div className="flex items-center gap-2">
              {form.conferenceUrl && <ConferenceLink url={form.conferenceUrl} />}
              {(!form.conferenceUrl || personalZoom) && (
                <button
                  type="button"
                  aria-label={personalZoom ? "Remove Zoom meeting" : undefined}
                  title={personalZoom ? "Remove Zoom meeting" : undefined}
                  className={cn(
                    buttonStyles.quiet,
                    "inline-flex min-h-8 items-center gap-2",
                    personalZoom && "px-2",
                  )}
                  onClick={() => set("conferenceUrl", personalZoom ? undefined : PERSONAL_ZOOM_URL)}
                >
                  {personalZoom ? (
                    <IconX aria-hidden size={16} />
                  ) : (
                    <>
                      <IconVideo aria-hidden size={16} />
                      Add Zoom meeting
                    </>
                  )}
                </button>
              )}
            </div>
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

/** Show a date and wall-clock time in the editor. */
const fieldsFor = (date: Date, zone: string, allDay: boolean, end: boolean) => {
  if (allDay) return { day: addDays(toDayKey(date), end ? -1 : 0), time: "09:00" }
  const zoned = zonedDateTime(date, zone)
  return {
    day: zoned.toPlainDate().toString(),
    time: zoned.toPlainTime().toString({ smallestUnit: "minute" }),
  }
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
