import { selectDay, type DayItems, type ShownEvent } from "@/data/selectDay"
import { useDoubleClickEdit } from "@/hooks/useDoubleClickEdit"
import { useElementSize } from "@/hooks/useElementSize"
import { useEndlessScroll } from "@/hooks/useEndlessScroll"
import { useEventHotkeys } from "@/hooks/useEventHotkeys"
import { useTaskDrop } from "@/hooks/useTaskDrop"
import type { CalendarStore } from "@/data/createCalendarStore"
import { addDays, formatDay, formatTime, fromDayKey, toDayKey, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { useEffect, useMemo, useRef, useState } from "react"
import { AllDayChip } from "./AllDayChip"
import { BusyBar } from "./BusyBar"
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
    () => Array.from({ length: units }, (_, i) => addDays(start, i * 7)),
    [start, units],
  )
  const today = toDayKey(now)
  const focusMonth = focus.slice(0, 7)
  const [selection, setSelection] = useState<{ day: DayKey; key: string } | null>(null)
  const selectedItems = selection && selectDay(data, selection.day, settings)
  const selected =
    selectedItems &&
    [...selectedItems.allDay, ...selectedItems.timed].find(event => event.key === selection.key)
  const deselect = () => setSelection(null)
  const editOnDoubleClick = useDoubleClickEdit(deselect)
  useEventHotkeys(selected ? selected.event : undefined, deselect)

  useEffect(() => void store.ensureDays(weeks[0], addDays(weeks.at(-1)!, 6)), [store, weeks])

  return (
    <div className="absolute inset-0">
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
                  onSelect={key => setSelection({ day, key })}
                  onDoubleClick={editOnDoubleClick}
                />
              ))}
            </div>
          )
        })}
      </div>
      {selected && selection && (
        <EventPopover
          event={selected}
          onClose={deselect}
          left={fromDayKey(selection.day).getDay() >= 4}
        />
      )}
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
  onSelect,
  onDoubleClick,
}: {
  day: DayKey
  items: DayItems
  isToday: boolean
  inFocusMonth: boolean
  rowHeight: number
  store: CalendarStore
  onSelect: (key: string) => void
  onDoubleClick: (event: ShownEvent) => void
}) {
  const drop = useTaskDrop(store, day)
  const isFirst = day.endsWith("-01")
  const busyStripes = items.stripes.filter(stripe => stripe.intervals.length)
  const entries = [
    ...items.allDay.map(event => (
      <AllDayChip
        key={event.key}
        event={event}
        onClick={() => onSelect(event.key)}
        onDoubleClick={() => onDoubleClick(event)}
      />
    )),
    ...items.tasks.map(task => <TaskItem key={task.id} task={task} />),
    ...items.timed.map(event => {
      const Element = event.busy ? "div" : "button"
      return (
        <Element
          key={event.key}
          type={event.busy ? undefined : "button"}
          title={`${event.title} · ${event.source}`}
          onClick={event.busy ? undefined : () => onSelect(event.key)}
          onDoubleClick={event.busy ? undefined : () => onDoubleClick(event)}
          className={cn(
            "flex min-w-0 items-center gap-[5px] text-left text-[11.5px] leading-[17px] focus-visible:outline-2 focus-visible:outline-stone-400",
            inFocusMonth ? "text-stone-900" : "text-stone-500",
          )}
        >
          <Dot color={event.color} />
          <span className="flex-none text-stone-400 tabular-nums">{formatTime(event.start)}</span>
          <span className="truncate">{event.busy ? `${event.title} · busy` : event.title}</span>
        </Element>
      )
    }),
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

type Props = ViewProps & {
  /** The day that names the active month. */
  focus: DayKey
}
