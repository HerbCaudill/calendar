import { selectDay, type DayItems } from "@/data/selectDay"
import { useElementSize } from "@/hooks/useElementSize"
import { useEndlessScroll } from "@/hooks/useEndlessScroll"
import { useTaskDrop } from "@/hooks/useTaskDrop"
import type { CalendarStore } from "@/data/createCalendarStore"
import { addDays, formatDay, formatTime, toDayKey, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AllDayChip } from "./AllDayChip"
import { BusyBar } from "./BusyBar"
import { Dot } from "./Dot"
import { TaskItem } from "./TaskItem"
import type { ViewProps } from "./types"

/** Weeks as rows, scrolling endlessly down a week at a time. */
export function MonthView(
  /** Component props. */
  { store, data, settings, now, target, onFocusChange }: Props,
) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const { height } = useElementSize(scrollRef)
  const rowHeight = height ? Math.max(MIN_ROW, (height - WEEKDAYS) / 5) : 0
  // The focus is the second row's Thursday, so it names the month that fills most of the view.
  const [focus, setFocus] = useState(addDays(target.day, 10))
  const reportFocus = useCallback(
    (top: DayKey) => {
      const day = addDays(top, 10)
      setFocus(day)
      onFocusChange(day)
    },
    [onFocusChange],
  )
  const { start, units } = useEndlessScroll({
    scrollRef,
    axis: "y",
    unitPx: rowHeight,
    unitDays: 7,
    target,
    onFocusChange: reportFocus,
  })
  const weeks = useMemo(
    () => Array.from({ length: units }, (_, i) => addDays(start, i * 7)),
    [start, units],
  )
  const today = toDayKey(now)
  const focusMonth = focus.slice(0, 7)

  useEffect(() => void store.ensureDays(weeks[0], addDays(weeks.at(-1)!, 6)), [store, weeks])

  return (
    <div
      ref={scrollRef}
      data-testid="month-scroller"
      className="absolute inset-0 snap-y snap-mandatory overflow-y-auto overscroll-none"
      style={{ scrollPaddingTop: WEEKDAYS }}
    >
      <div
        className="sticky top-0 z-10 flex border-b border-stone-200 bg-white"
        style={{ paddingLeft: GUTTER, height: WEEKDAYS }}
      >
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(name => (
          <div key={name} className="flex-1 px-2.5 py-1.5 text-xs font-medium text-stone-500">
            {name}
          </div>
        ))}
      </div>
      {weeks.map(week => {
        const days = Array.from({ length: 7 }, (_, i) => addDays(week, i))
        const first = days.find(day => day.endsWith("-01"))
        return (
          <div
            key={week}
            className="flex snap-start border-b border-stone-200"
            style={{ height: rowHeight }}
          >
            <div className="relative flex-none" style={{ width: GUTTER }}>
              {first && (
                <span
                  className={cn(
                    "absolute top-2.5 left-2.5 rotate-180 text-xs font-semibold [writing-mode:vertical-rl]",
                    first.slice(0, 7) === focusMonth ? "text-stone-900" : "text-stone-400",
                  )}
                >
                  {formatDay(first, "month")}
                </span>
              )}
            </div>
            {days.map(day => (
              <MonthDay
                key={day}
                day={day}
                items={selectDay(data, day, settings)}
                isToday={day === today}
                inFocusMonth={day.slice(0, 7) === focusMonth}
                rowHeight={rowHeight}
                store={store}
              />
            ))}
          </div>
        )
      })}
    </div>
  )
}

/** One day: its date, as many items as fit, and busy bars along the bottom. */
function MonthDay({
  day,
  items,
  isToday,
  inFocusMonth,
  rowHeight,
  store,
}: {
  day: DayKey
  items: DayItems
  isToday: boolean
  inFocusMonth: boolean
  rowHeight: number
  store: CalendarStore
}) {
  const drop = useTaskDrop(store, day)
  const isFirst = day.endsWith("-01")
  const busyStripes = items.stripes.filter(stripe => stripe.intervals.length)
  const entries = [
    ...items.allDay.map(event => <AllDayChip key={event.key} event={event} />),
    ...items.tasks.map(task => <TaskItem key={task.id} task={task} />),
    ...items.timed.map(event => (
      <div
        key={event.key}
        title={`${event.title} · ${event.source}`}
        className={cn(
          "flex items-center gap-[5px] text-[11.5px] leading-[17px]",
          inFocusMonth ? "text-stone-900" : "text-stone-500",
        )}
      >
        <Dot color={event.color} />
        <span className="flex-none text-stone-400 tabular-nums">{formatTime(event.start)}</span>
        <span className="truncate">{event.busy ? `${event.title} · busy` : event.title}</span>
      </div>
    )),
  ]
  const room = Math.max(
    1,
    Math.floor((rowHeight - 7 - 22 - 3 - (busyStripes.length ? 14 : 4)) / 18),
  )
  const visible = entries.length > room ? entries.slice(0, room - 1) : entries
  const hidden = entries.length - visible.length

  return (
    <div
      data-day={day}
      aria-label={formatDay(day, "long")}
      {...drop.handlers}
      className={cn(
        "relative min-w-0 flex-1 border-l border-stone-200 px-[9px] pt-[7px]",
        inFocusMonth ? "bg-white" : "bg-stone-50",
        drop.over && "bg-stone-100",
      )}
    >
      <div className="flex h-[22px] items-center">
        <span
          className={cn(
            "text-[12.5px]",
            isToday
              ? "h-[22px] min-w-[22px] rounded-full bg-stone-900 px-1.5 text-center leading-[22px] font-semibold text-white"
              : inFocusMonth
                ? "text-stone-900"
                : "text-stone-400",
            (isToday || isFirst) && "font-semibold",
            !isToday && !isFirst && "font-medium",
          )}
        >
          {isFirst ? `1 ${formatDay(day, "shortMonth")}` : Number(day.slice(8))}
        </span>
      </div>
      <div className="mt-[3px] flex flex-col gap-px">
        {visible}
        {hidden > 0 && (
          <div className="text-[11px] leading-[17px] text-stone-500">{hidden} more</div>
        )}
      </div>
      {busyStripes.length > 0 && (
        <div className="absolute inset-x-[9px] bottom-2 flex flex-col gap-0.5">
          {busyStripes.map(stripe => (
            <BusyBar key={stripe.id} day={day} stripe={stripe} />
          ))}
        </div>
      )}
    </div>
  )
}

/** Height of the weekday names. */
const WEEKDAYS = 28
/** Width of the month names. */
const GUTTER = 36
/** Smallest week row. */
const MIN_ROW = 110

type Props = ViewProps
