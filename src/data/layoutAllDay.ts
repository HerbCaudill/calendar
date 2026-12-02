import { toDayKey, type DayKey } from "@/lib/dates"
import type { DayItems, ShownEvent } from "./selectDay"

/** Join consecutive all-day occurrences and pack them into the first available rows. */
export function layoutAllDay(
  /** Consecutive dates that share a canvas. */
  days: DayKey[],
  /** Visible items for each date, in the same order. */
  items: DayItems[],
) {
  const segments: Segment[] = []
  const lastByEvent = new Map<string, Segment>()
  items.forEach(({ allDay }, column) => {
    for (const event of allDay) {
      const last = lastByEvent.get(event.key)
      if (last?.end === column) {
        last.end = column + 1
      } else {
        const segment = { event, start: column, end: column + 1 }
        segments.push(segment)
        lastByEvent.set(event.key, segment)
      }
    }
  })

  const rowEnds: number[] = []
  const rowsByDay = days.map(() => 0)
  const bars = segments
    .sort((a, b) => a.start - b.start || b.end - a.end)
    .map(segment => {
      const { event, start, end } = segment
      const available = rowEnds.findIndex(rowEnd => rowEnd <= start)
      const row = available === -1 ? rowEnds.length : available
      rowEnds[row] = end
      for (let column = start; column < end; column++)
        rowsByDay[column] = Math.max(rowsByDay[column], row + 1)

      return {
        ...segment,
        row,
        continuesBefore: toDayKey(event.start) < days[start],
        continuesAfter: toDayKey(new Date(event.end.getTime() - 1)) > days[end - 1],
      }
    })

  return { bars, rowsByDay }
}

/** An event clipped to the consecutive columns in which it appears. */
type Segment = {
  /** What to display and open on selection. */
  event: ShownEvent
  /** First column, inclusive and zero-based. */
  start: number
  /** Last column, exclusive and zero-based. */
  end: number
}
