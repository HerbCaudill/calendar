import { useEditing } from "@/hooks/useEditing"
import type { ShownEvent } from "@/data/selectDay"
import { addDays, atHour, hourOf, type DayKey } from "@/lib/dates"
import { useEffect, useRef, useState, type PointerEvent } from "react"

/**
 * Drag on the hourly grid: move an event across hours and days, stretch its end, or sweep out a
 * new one on an empty stretch. Times snap to 15 minutes, 5 with ⌘ or Ctrl held, 1 with Shift.
 */
export function useGridDrag(
  /** Grid geometry. */
  { hourPx, columnWidth, onSelect }: Options,
) {
  const editing = useEditing()
  const [preview, setPreview] = useState<Preview | null>(null)
  const drag = useRef<Drag | null>(null)

  useEffect(() => {
    const onMove = (event: globalThis.PointerEvent) => {
      const current = drag.current
      if (!current || current.mode === "select") return
      const dx = event.clientX - current.x
      const dy = event.clientY - current.y
      if (!current.moved && Math.abs(dx) + Math.abs(dy) < 4) return
      current.moved = true
      const snap = event.shiftKey ? 1 / 60 : event.metaKey || event.ctrlKey ? 5 / 60 : 0.25
      const round = (hour: number) => Math.round(hour / snap) * snap
      const hours = dy / hourPx
      const { day, startHour, endHour } = current
      let times: Times
      if (current.mode === "move") {
        const days = Math.round(dx / columnWidth)
        const start = atHour(addDays(day, days), round(startHour + hours))
        times = { start, end: new Date(start.getTime() + (endHour - startHour) * 3_600_000) }
      } else if (current.mode === "resize") {
        times = {
          start: atHour(day, startHour),
          end: atHour(day, Math.max(startHour + snap, round(endHour + hours))),
        }
      } else {
        const a = startHour
        const b = round(startHour + hours)
        times = {
          start: atHour(day, Math.min(a, b)),
          end: atHour(day, Math.max(a, b, Math.min(a, b) + snap)),
        }
      }
      current.times = times
      setPreview({
        key: current.event?.key,
        ...times,
        title: current.event?.title ?? "New event",
        color: current.event?.color,
        outlined: current.event?.outlined,
      })
    }

    const onUp = () => {
      const current = drag.current
      drag.current = null
      setPreview(null)
      if (!current) return
      if (!current.moved || !current.times) {
        if (current.event) onSelect(current.event.key)
        return
      }
      if (current.mode === "create") editing.create({ ...current.times, allDay: false })
      else if (current.event?.event) editing.move(current.event.event, current.times)
    }

    const cancel = () => {
      drag.current = null
      setPreview(null)
    }
    window.addEventListener("pointercancel", cancel)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    return () => {
      window.removeEventListener("pointercancel", cancel)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
    }
  }, [hourPx, columnWidth, editing, onSelect])

  /** Start dragging an event, or its bottom edge to resize it. */
  const startEventDrag = (
    event: PointerEvent,
    shown: ShownEvent,
    day: DayKey,
    mode: "move" | "resize",
  ) => {
    if (event.button !== 0) return
    event.stopPropagation()
    const draggable = shown.event && !shown.allDay && editing.canEdit(shown.event)
    drag.current = {
      // Read-only events can still be clicked to select them.
      mode: draggable ? mode : "select",
      event: shown,
      day,
      startHour: hourOf(shown.start, day),
      endHour: hourOf(shown.end, day),
      x: event.clientX,
      y: event.clientY,
      moved: false,
    }
  }

  /** Start sweeping out a new event from a point on an empty part of a day. */
  const startCreateDrag = (event: PointerEvent<HTMLElement>, day: DayKey) => {
    if (event.button !== 0 || event.pointerType === "touch") return
    const top = event.currentTarget.getBoundingClientRect().top
    const hour = Math.floor(((event.clientY - top) / hourPx) * 4) / 4
    drag.current = {
      mode: "create",
      day,
      startHour: hour,
      endHour: hour,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    }
  }

  return { preview, startEventDrag, startCreateDrag }
}

/** Start and end of a dragged or new event. */
type Times = {
  /** Start. */
  start: Date
  /** Exclusive end. */
  end: Date
}

/** Where a drag would put its event, for drawing it while dragging. */
export type Preview = Times & {
  /** The dragged event's key, so its original can fade; absent when creating. */
  key?: string
  /** Title to show. */
  title: string
  /** The dragged event's color, when moving or resizing an event. */
  color?: string
  /** Preserve the dragged event's RSVP outline. */
  outlined?: boolean
}

/** A drag in progress. */
type Drag = {
  /** What the drag does; "select" for events Herb can't change. */
  mode: "move" | "resize" | "create" | "select"
  /** The event being dragged. */
  event?: ShownEvent
  /** The day the drag started on. */
  day: DayKey
  /** The event's start, or the pointer's hour when creating, in hours from the day's midnight. */
  startHour: number
  /** The event's end in hours. */
  endHour: number
  /** Pointer start. */
  x: number
  /** Pointer start. */
  y: number
  /** Whether the pointer has moved far enough to count as a drag. */
  moved: boolean
  /** The latest times. */
  times?: Times
}

type Options = {
  /** Height of an hour. */
  hourPx: number
  /** Width of a day. */
  columnWidth: number
  /** Select an event that was clicked rather than dragged. */
  onSelect: (key: string) => void
}
