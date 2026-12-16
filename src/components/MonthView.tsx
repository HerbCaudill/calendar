import type { CalendarStore } from "@/data/createCalendarStore"
import { layoutAllDay } from "@/data/layoutAllDay"
import { selectDay, type DayItems, type ShownEvent } from "@/data/selectDay"
import { useDoubleClickEdit } from "@/hooks/useDoubleClickEdit"
import { useElementSize } from "@/hooks/useElementSize"
import { useEndlessScroll } from "@/hooks/useEndlessScroll"
import { useEventHotkeys } from "@/hooks/useEventHotkeys"
import { useTaskDrop } from "@/hooks/useTaskDrop"
import { addDays, formatDay, formatTime, fromDayKey, toDayKey, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AllDayChip } from "./AllDayChip"
import { BusyBar } from "./BusyBar"
import { ALL_DAY_ROW_HEIGHT } from "./constants"
import { Dot } from "./Dot"
import { EventPopover } from "./EventPopover"
import { TaskItem } from "./TaskItem"
import type { ViewProps } from "./types"

/** Weeks as rows, scrolling endlessly down a week at a time. */
export function MonthView(
  /** Component props. */
  { store, data, settings, now, target, focus, onFocusChange }: Props,
) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const { height } = useElementSize(scrollRef)
  const rowHeight = height ? Math.max(MIN_ROW, (height - WEEKDAYS) / 5) : 0
  const { start, units } = useEndlessScroll({
    scrollRef,
    axis: "y",
    unitPx: rowHeight,
    unitDays: 7,
    target,
    onFocusChange,
  })
  const weeks = useMemo(
    () =>
      Array.from({ length: units }, (_, i) => {
        const days = Array.from({ length: 7 }, (_, j) => addDays(start, i * 7 + j))
        return { days, items: days.map(day => selectDay(data, day, settings)) }
      }),
    [start, units, data, settings],
  )
  const [selection, setSelection] = useState<{ day: DayKey; key: string } | null>(null)
  const selectedItems = selection && selectDay(data, selection.day, settings)
  const selected =
    selectedItems &&
    [...selectedItems.allDay, ...selectedItems.timed].find(event => event.key === selection.key)
  const deselect = useCallback(() => setSelection(null), [])
  const editOnDoubleClick = useDoubleClickEdit(deselect)
  useEventHotkeys(selected ? selected.event : undefined, deselect)
  const today = toDayKey(now)
  const focusMonth = focus.slice(0, 7)

  useEffect(
    () => void store.ensureDays(start, addDays(start, units * 7 - 1)),
    [store, start, units],
  )

  return (
    <>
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
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(name => (
            <div
              key={name}
              className="min-w-0 flex-1 px-2.5 py-1.5 text-xs font-medium text-stone-500"
            >
              {name}
            </div>
          ))}
        </div>
        {weeks.map(({ days, items }) => (
          <MonthWeek
            key={days[0]}
            days={days}
            items={items}
            today={today}
            focusMonth={focusMonth}
            height={rowHeight}
            store={store}
            onSelect={setSelection}
            onDoubleClick={editOnDoubleClick}
          />
        ))}
      </div>
      {selected && selection && (
        <EventPopover
          event={selected}
          onClose={deselect}
          left={fromDayKey(selection.day).getDay() >= 4}
        />
      )}
    </>
  )
}

/** Place all-day bars across a week and fit the remaining entries below them. */
function MonthWeek(
  /** Component props. */
  { days, items, today, focusMonth, height, store, onSelect, onDoubleClick }: MonthWeekProps,
) {
  const first = days.find(day => day.endsWith("-01"))
  const isJanuary = first?.slice(5, 7) === "01"
  const { bars, rowsByDay } = layoutAllDay(days, items)
  const rooms = items.map(({ stripes }) => {
    const footer = stripes.some(stripe => stripe.intervals.length) ? 14 : 4
    return Math.max(1, Math.floor((height - ENTRIES_TOP - footer) / ALL_DAY_ROW_HEIGHT))
  })
  const shortest = Math.min(...rooms)
  // Keep the last line available for the overflow count when an all-day bar would cover it.
  const needsOverflowLine = rowsByDay.some(
    (rows, i) =>
      rows >= shortest && rows + items[i].tasks.length + items[i].timed.length > shortest,
  )
  const visibleBars = bars.filter(bar => bar.row < shortest - Number(needsOverflowLine))

  return (
    <div className="relative flex snap-start border-b border-stone-200" style={{ height }}>
      <div className="relative flex-none" style={{ width: GUTTER }}>
        {first && (
          <h2
            className={cn(
              "absolute top-2.5 left-2.5 rotate-180 text-xs font-semibold [writing-mode:vertical-rl]",
              isJanuary || first.slice(0, 7) === focusMonth ? "text-stone-900" : "text-stone-400",
            )}
          >
            {formatDay(first, isJanuary ? "monthYear" : "month")}
          </h2>
        )}
      </div>
      <div className="grid min-w-0 flex-1 grid-cols-7">
        {days.map((day, i) => {
          const dayBars = visibleBars.filter(bar => bar.start <= i && i < bar.end)
          return (
            <MonthDay
              key={day}
              day={day}
              items={items[i]}
              isToday={day === today}
              inFocusMonth={day.slice(0, 7) === focusMonth}
              occupiedRows={Math.max(0, ...dayBars.map(bar => bar.row + 1))}
              hiddenBars={items[i].allDay.length - dayBars.length}
              room={rooms[i]}
              store={store}
              onSelect={key => onSelect({ day, key })}
              onDoubleClick={onDoubleClick}
            />
          )
        })}
      </div>
      <div
        className="pointer-events-none absolute right-0 grid grid-cols-7"
        style={{ left: GUTTER, top: ENTRIES_TOP, gridAutoRows: ALL_DAY_ROW_HEIGHT }}
      >
        {visibleBars.map(({ event, start, end, row, continuesBefore, continuesAfter }) => (
          <AllDayChip
            key={`${event.key}:${start}`}
            event={event}
            solid
            continuesBefore={continuesBefore}
            continuesAfter={continuesAfter}
            className="mx-[9px]"
            style={{ gridColumn: `${start + 1} / ${end + 1}`, gridRow: row + 1 }}
            onSelect={() => onSelect({ day: days[start], key: event.key })}
            onDoubleClick={() => onDoubleClick(event)}
          />
        ))}
      </div>
    </div>
  )
}

/** One day: its date, as many items as fit, and busy bars along the bottom. */
function MonthDay(
  /** Component props. */
  {
    day,
    items,
    isToday,
    inFocusMonth,
    occupiedRows,
    hiddenBars,
    room,
    store,
    onSelect,
    onDoubleClick,
  }: MonthDayProps,
) {
  const drop = useTaskDrop(store, day)
  const isFirst = day.endsWith("-01")
  const busyStripes = items.stripes.filter(stripe => stripe.intervals.length)
  const entries = [
    ...items.tasks.map(task => <TaskItem key={task.id} task={task} />),
    ...items.timed.map(event => {
      const Element = event.busy ? "div" : "button"
      return (
        <Element
          key={event.key}
          {...(!event.busy && {
            type: "button" as const,
            onClick: () => onSelect(event.key),
            onDoubleClick: () => onDoubleClick(event),
          })}
          title={`${event.title} · ${event.source}`}
          className={cn(
            "flex items-center gap-[5px] rounded text-left text-[11.5px] leading-[18px] focus-visible:outline-2 focus-visible:outline-stone-400",
            inFocusMonth ? "text-stone-900" : "text-stone-500",
          )}
        >
          <Dot color={event.color} outlined={event.outlined} />
          <span className="flex-none text-stone-400 tabular-nums">{formatTime(event.start)}</span>
          <span className="truncate">{event.busy ? `${event.title} · busy` : event.title}</span>
        </Element>
      )
    }),
  ]
  const remaining = room - occupiedRows
  const overflow = hiddenBars > 0 || entries.length > remaining
  const visible = overflow ? entries.slice(0, Math.max(0, remaining - 1)) : entries
  const hidden = entries.length - visible.length + hiddenBars

  return (
    <div
      data-day={day}
      aria-label={formatDay(day, "long")}
      {...drop.handlers}
      className={cn(
        "relative min-w-0 border-l border-stone-200 px-[9px] pt-[7px]",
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
      <div
        className="mt-[3px] flex flex-col gap-px"
        style={{ paddingTop: occupiedRows * ALL_DAY_ROW_HEIGHT }}
      >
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
/** Offset for events below the date. */
const ENTRIES_TOP = 7 + 22 + 3

type MonthWeekProps = {
  /** The seven dates in this row. */
  days: DayKey[]
  /** Visible items by date. */
  items: DayItems[]
  /** Today's date. */
  today: DayKey
  /** The active month as YYYY-MM. */
  focusMonth: string
  /** Available height for this week. */
  height: number
  /** Store used to reschedule tasks. */
  store: CalendarStore
  /** Open an all-day event. */
  onSelect: (selection: { day: DayKey; key: string }) => void
  /** Edit a writable event. */
  onDoubleClick: (event: ShownEvent) => void
}

type MonthDayProps = {
  /** This cell's date. */
  day: DayKey
  /** Visible items for this date. */
  items: DayItems
  /** Whether to mark this date as today. */
  isToday: boolean
  /** Whether this date belongs to the active month. */
  inFocusMonth: boolean
  /** Rows above the daily entries, reserved for bars. */
  occupiedRows: number
  /** All-day bars counted in this day's overflow. */
  hiddenBars: number
  /** Total entry lines that fit in this cell. */
  room: number
  /** Store used to reschedule tasks. */
  store: CalendarStore
  /** Show a timed event's details. */
  onSelect: (key: string) => void
  /** Edit a writable event. */
  onDoubleClick: (event: ShownEvent) => void
}

type Props = ViewProps & {
  /** The day that names the active month. */
  focus: DayKey
}
