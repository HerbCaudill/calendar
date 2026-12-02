import { atHour, type DayKey } from "@/lib/dates"
import { expect, it } from "vitest"
import { layoutAllDay } from "../layoutAllDay"
import type { ShownEvent } from "../selectDay"

it("clips spans at exclusive dates, stacks overlaps and reuses open rows", () => {
  const days = ["2026-03-28", "2026-03-29", "2026-03-30", "2026-03-31"]
  const trip = event("Trip", "2026-03-27", "2026-03-30")
  const visit = event("Visit", "2026-03-29", "2026-04-02")
  const holiday = event("Holiday", "2026-03-30", "2026-03-31")
  const items = [[trip], [trip, visit], [visit, holiday], [visit]].map(allDay => ({
    allDay,
    timed: [],
    tasks: [],
    stripes: [],
  }))

  const { bars, rowsByDay } = layoutAllDay(days, items)
  expect(bars).toEqual([
    { event: trip, start: 0, end: 2, row: 0, continuesBefore: true, continuesAfter: false },
    { event: visit, start: 1, end: 4, row: 1, continuesBefore: false, continuesAfter: true },
    { event: holiday, start: 2, end: 3, row: 0, continuesBefore: false, continuesAfter: false },
  ])
  expect(rowsByDay).toEqual([1, 2, 2, 2])
})

/** An all-day event whose end date is exclusive. */
const event = (title: string, start: DayKey, end: DayKey): ShownEvent => ({
  key: title,
  title,
  start: atHour(start, 0),
  end: atHour(end, 0),
  allDay: true,
  busy: false,
  color: "#57534e",
  source: "Calendar",
})
