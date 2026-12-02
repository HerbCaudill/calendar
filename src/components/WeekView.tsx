import { selectDay, type DayItems } from "@/data/selectDay"
import { useElementSize } from "@/hooks/useElementSize"
import { useEndlessScroll } from "@/hooks/useEndlessScroll"
import { addDays, formatDay, hourOf, toDayKey, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { AllDayChip } from "./AllDayChip"
import { DayColumn } from "./DayColumn"
import { TaskItem } from "./TaskItem"
import type { ViewProps } from "./types"

/** Days side by side on an hourly grid, scrolling endlessly sideways a day at a time. */
export function WeekView(
  /** Component props. */
  { daysPerView, store, data, settings, now, target, onFocusChange }: Props,
) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const { width } = useElementSize(scrollRef)
  const columnWidth = width ? (width - GUTTER) / daysPerView : 0
  const { start, units } = useEndlessScroll({
    scrollRef,
    axis: "x",
    unitPx: columnWidth,
    unitDays: 1,
    target,
    onFocusChange,
  })
  const days = useMemo(
    () => Array.from({ length: units }, (_, i) => addDays(start, i)),
    [start, units],
  )
  const items = useMemo(
    () => days.map(day => selectDay(data, day, settings)),
    [days, data, settings],
  )
  const today = toDayKey(now)

  useEffect(() => void store.ensureDays(days[0], days.at(-1)!), [store, days])

  // Open on the working day rather than midnight.
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = FIRST_HOUR * HOUR_PX - 10
  }, [])

  const allDayRows = Math.max(1, ...items.map(i => i.allDay.length + i.tasks.length))
  const allDayHeight = allDayRows * 19 + 8

  return (
    <div
      ref={scrollRef}
      data-testid="week-scroller"
      className="absolute inset-0 snap-x snap-mandatory overflow-auto overscroll-none"
      style={{ scrollPaddingLeft: GUTTER }}
    >
      <div className="relative" style={{ width: GUTTER + days.length * columnWidth }}>
        {/* Day headers and the all-day area stay put while the hours scroll. */}
        <div className="sticky top-0 z-20 flex border-b border-stone-200 bg-white">
          <div className="sticky left-0 z-10 flex-none bg-white" style={{ width: GUTTER }} />
          {days.map((day, i) => (
            <DayHeader
              key={day}
              day={day}
              isToday={day === today}
              items={items[i]}
              width={columnWidth}
              allDayHeight={allDayHeight}
            />
          ))}
        </div>
        <div className="flex">
          <HourGutter />
          {days.map((day, i) => (
            <DayColumn
              key={day}
              day={day}
              items={items[i]}
              width={columnWidth}
              hourPx={HOUR_PX}
              nowHour={day === today ? hourOf(now, day) : undefined}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

/** A day's name and date, above its all-day events and snoozed tasks. */
function DayHeader({
  day,
  isToday,
  items,
  width,
  allDayHeight,
}: {
  day: DayKey
  isToday: boolean
  items: DayItems
  width: number
  allDayHeight: number
}) {
  return (
    <div
      data-day={day}
      aria-label={formatDay(day, "long")}
      className="flex-none border-l border-stone-100"
      style={{ width }}
    >
      <div className="flex h-[50px] items-center gap-1.5 px-3">
        <span
          className={cn(
            "text-xs",
            isToday ? "font-semibold text-stone-900" : "font-medium text-stone-500",
          )}
        >
          {formatDay(day, "weekday")}
        </span>
        <span
          className={cn(
            "text-[15px] font-semibold",
            isToday
              ? "inline-block h-6 min-w-6 rounded-full bg-stone-900 text-center leading-6 text-white"
              : "text-stone-900",
          )}
        >
          {Number(day.slice(8))}
        </span>
      </div>
      <div className="flex flex-col gap-px px-1.5 pt-1" style={{ height: allDayHeight }}>
        {items.allDay.map(event => (
          <AllDayChip key={event.key} event={event} />
        ))}
        {items.tasks.map(task => (
          <TaskItem key={task.id} task={task} />
        ))}
      </div>
    </div>
  )
}

/** Hour labels down the left edge. */
function HourGutter() {
  return (
    <div
      className="sticky left-0 z-10 flex-none bg-white"
      style={{ width: GUTTER, height: 24 * HOUR_PX }}
      aria-hidden
    >
      {Array.from({ length: 23 }, (_, i) => i + 1).map(hour => (
        <span
          key={hour}
          className="absolute right-2 text-[10.5px] leading-[14px] text-stone-400"
          style={{ top: hour * HOUR_PX - 7 }}
        >
          {hour}:00
        </span>
      ))}
    </div>
  )
}

/** Width of the hour labels. */
const GUTTER = 50
/** Height of one hour. */
const HOUR_PX = 44
/** The hour at the top when the view opens. */
const FIRST_HOUR = 7

type Props = ViewProps & {
  /** 7 for the week view, 1 for the day view. */
  daysPerView: number
}
