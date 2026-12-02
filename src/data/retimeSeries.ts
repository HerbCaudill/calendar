import { fromDayKey, toDayKey } from "@/lib/dates"
import { localTimeZone } from "@/lib/dates/localTimeZone"
import { zonedDateTime } from "@/lib/dates/zonedDateTime"
import { Temporal } from "temporal-polyfill"
import type { CalendarEvent, EventDraft } from "./types"

/** Apply an occurrence's wall-time edits to its series, even across a daylight-saving boundary. */
export function retimeSeries(
  /** The original series. */
  series: CalendarEvent,
  /** The occurrence open in the editor. */
  event: CalendarEvent,
  /** Edits made to that occurrence. */
  changes: Partial<EventDraft>,
  /** Zone for timed events with no attached zone. */
  fallbackZone = localTimeZone(),
): Pick<EventDraft, "start" | "end" | "allDay" | "startTimeZone" | "endTimeZone"> {
  const allDay = changes.allDay ?? event.allDay
  const startTimeZone = changes.startTimeZone ?? series.startTimeZone ?? fallbackZone
  const endTimeZone = changes.endTimeZone ?? series.endTimeZone ?? startTimeZone

  const retime = (edge: "start" | "end", zone: string) => {
    const field = edge === "start" ? "startTimeZone" : "endTimeZone"
    const wall = (date: Date, allDay: boolean, zone: string) =>
      allDay
        ? Temporal.PlainDateTime.from(toDayKey(date))
        : zonedDateTime(date, zone).toPlainDateTime()
    const oldWall = wall(event[edge], event.allDay, event[field] ?? series[field] ?? fallbackZone)
    const newWall = wall(changes[edge] ?? event[edge], allDay, zone)
    const masterWall = wall(series[edge], series.allDay, series[field] ?? fallbackZone)
    const updated = masterWall.add(oldWall.until(newWall, { largestUnit: "days" }))
    return allDay
      ? fromDayKey(updated.toPlainDate().toString())
      : new Date(updated.toZonedDateTime(zone).epochMilliseconds)
  }
  return {
    allDay,
    start: retime("start", startTimeZone),
    end: retime("end", endTimeZone),
    startTimeZone,
    endTimeZone,
  }
}
