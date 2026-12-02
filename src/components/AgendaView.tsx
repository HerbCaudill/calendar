import { selectDay, type DayItems, type ShownEvent, type Stripe } from "@/data/selectDay"
import { useDoubleClickEdit } from "@/hooks/useDoubleClickEdit"
import { useEventHotkeys } from "@/hooks/useEventHotkeys"
import { useHotkeys } from "@/hooks/useHotkeys"
import { useTaskDrop } from "@/hooks/useTaskDrop"
import type { CalendarStore } from "@/data/createCalendarStore"
import {
  addDays,
  daysBetween,
  formatDay,
  formatTime,
  formatTimeRange,
  toDayKey,
  type DayKey,
} from "@/lib/dates"
import { cn } from "@/lib/utils"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { BusyBar } from "./BusyBar"
import { Dot } from "./Dot"
import { EventDetail } from "./EventDetail"
import { TaskItem } from "./TaskItem"
import type { ViewProps } from "./types"

/** Days as an endless list, with the selected event in a detail pane. */
export function AgendaView(
  /** Component props. */
  { store, data, settings, now, target, onFocusChange }: Props,
) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [range, setRange] = useState(() => ({ start: addDays(target.day, -BEFORE), count: COUNT }))
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  // Content height before days are added above, to keep the view still afterwards.
  const heightBeforePrepend = useRef<number | null>(null)
  const pendingDay = useRef<DayKey | null>(target.day)
  const today = toDayKey(now)

  const days = useMemo(
    () => Array.from({ length: range.count }, (_, i) => addDays(range.start, i)),
    [range],
  )
  const items = useMemo(
    () => days.map(day => selectDay(data, day, settings)),
    [days, data, settings],
  )
  const events = useMemo(
    () => items.flatMap(i => [...i.allDay, ...i.timed]).filter(event => !event.busy),
    [items],
  )
  const selected = events.find(event => event.key === selectedKey)

  useEffect(() => void store.ensureDays(days[0], days.at(-1)!), [store, days])

  const scrollToDay = useCallback((day: DayKey, smooth: boolean) => {
    const section = scrollRef.current?.querySelector<HTMLElement>(`[data-day="${day}"]`)
    scrollRef.current?.scrollTo({
      top: section?.offsetTop ?? 0,
      behavior: smooth ? "smooth" : "instant",
    })
  }, [])

  // Go to the target, moving the list there if it isn't already loaded.
  useLayoutEffect(() => {
    const offset = daysBetween(range.start, target.day)
    if (offset >= 0 && offset < range.count - 7) scrollToDay(target.day, target.smooth)
    else {
      pendingDay.current = target.day
      setRange({ start: addDays(target.day, -BEFORE), count: COUNT })
    }
    // Only a new target should move the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  // After the list changes, finish a pending jump or keep the view still after adding days above.
  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return
    if (pendingDay.current) {
      scrollToDay(pendingDay.current, false)
      pendingDay.current = null
    } else if (heightBeforePrepend.current !== null) {
      element.scrollTop += element.scrollHeight - heightBeforePrepend.current
      heightBeforePrepend.current = null
    }
  }, [range, scrollToDay])

  // Report the first visible day, and add days as either end comes near.
  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const sections = element.querySelectorAll<HTMLElement>("[data-day]")
        const first = [...sections].find(s => s.offsetTop + s.offsetHeight > element.scrollTop + 1)
        if (first?.dataset.day) onFocusChange(first.dataset.day)
        const fromBottom = element.scrollHeight - element.scrollTop - element.clientHeight
        if (fromBottom < LOAD_AHEAD_PX) setRange(r => ({ ...r, count: r.count + EXTEND }))
        if (element.scrollTop < LOAD_AHEAD_PX && heightBeforePrepend.current === null) {
          heightBeforePrepend.current = element.scrollHeight
          setRange(r => ({ start: addDays(r.start, -EXTEND), count: r.count + EXTEND }))
        }
      })
    }
    element.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      element.removeEventListener("scroll", onScroll)
    }
  }, [onFocusChange])

  // Keep the selected event in view.
  useEffect(() => {
    if (selectedKey)
      scrollRef.current
        ?.querySelector(`[data-event="${CSS.escape(selectedKey)}"]`)
        ?.scrollIntoView({ block: "nearest" })
  }, [selectedKey])

  const move = (direction: 1 | -1) => {
    const index = events.findIndex(event => event.key === selectedKey)
    const next =
      index === -1
        ? direction === 1
          ? events.find(event => event.end > now)
          : events.findLast(event => event.end <= now)
        : events[index + direction]
    if (next) setSelectedKey(next.key)
  }
  useHotkeys({
    ArrowDown: () => move(1),
    j: () => move(1),
    ArrowUp: () => move(-1),
    k: () => move(-1),
  })
  useEventHotkeys(selected?.event, () => setSelectedKey(null))

  return (
    <div className="absolute inset-0 flex">
      <div
        ref={scrollRef}
        data-testid="agenda-scroller"
        className="relative w-[520px] flex-none overflow-y-auto overscroll-none border-r border-stone-200 px-[30px] pb-10"
      >
        {days.map((day, i) => (
          <AgendaDay
            key={day}
            day={day}
            items={items[i]}
            today={today}
            now={now}
            selectedKey={selectedKey}
            onSelect={setSelectedKey}
            store={store}
          />
        ))}
      </div>
      <div className="min-w-0 flex-1 overflow-y-auto bg-stone-50 px-8 py-6">
        {selected ? (
          <EventDetail event={selected} onClose={() => setSelectedKey(null)} />
        ) : (
          <p className="pt-10 text-center text-[13px] text-stone-400">No event selected</p>
        )}
      </div>
    </div>
  )
}

/** A day's heading, tasks, events with a now line, and busy bars. */
function AgendaDay({
  day,
  items,
  today,
  now,
  selectedKey,
  onSelect,
  store,
}: {
  day: DayKey
  items: DayItems
  today: DayKey
  now: Date
  selectedKey: string | null
  onSelect: (key: string | null) => void
  store: CalendarStore
}) {
  const drop = useTaskDrop(store, day)
  const isToday = day === today
  const events = [...items.allDay, ...items.timed]
  const nowIndex = isToday ? events.findIndex(event => !event.allDay && event.start > now) : -1
  const empty = !events.length && !items.tasks.length

  return (
    <section
      data-day={day}
      aria-label={formatDay(day, "long")}
      {...drop.handlers}
      className={cn("rounded-md pt-6", drop.over && "bg-stone-100")}
    >
      <h2 className="flex items-center gap-2.5 border-b border-stone-200 pb-2">
        <span className="text-[17px] font-semibold">{formatDay(day, "long")}</span>
        {isToday && (
          <span className="rounded bg-stone-900 px-1.5 text-[11px] font-semibold text-white">
            Today
          </span>
        )}
      </h2>
      {items.tasks.length > 0 && (
        <div className="mt-2 flex flex-col gap-2">
          {items.tasks.map(task => (
            <TaskItem key={task.id} task={task} size="regular" showSnoozed />
          ))}
        </div>
      )}
      {empty && <p className="mt-2 text-[13px] text-stone-400">Nothing scheduled</p>}
      <div className="mt-1">
        {events.map((event, i) => (
          <div key={event.key}>
            {i === nowIndex && <NowLine now={now} />}
            <AgendaEvent
              event={event}
              past={event.end <= now}
              selected={event.key === selectedKey}
              onSelect={onSelect}
            />
          </div>
        ))}
        {isToday && nowIndex === -1 && events.length > 0 && <NowLine now={now} />}
      </div>
      {items.stripes.map(stripe => (
        <AgendaBusy key={stripe.id} day={day} stripe={stripe} now={isToday ? now : undefined} />
      ))}
    </section>
  )
}

/** One event row; busy blocks show but can't be selected. */
function AgendaEvent({
  event,
  past,
  selected,
  onSelect,
}: {
  event: ShownEvent
  past: boolean
  selected: boolean
  onSelect: (key: string | null) => void
}) {
  const editOnDoubleClick = useDoubleClickEdit(() => onSelect(null))
  const content = (
    <>
      <span className="w-[92px] flex-none pt-px text-[12.5px] text-stone-500 tabular-nums">
        {event.allDay ? "All day" : formatTimeRange(event.start, event.end)}
      </span>
      <span className="mt-1.5 flex">
        <Dot color={event.color} size={7} />
      </span>
      <span className="-mt-px min-w-0 flex-1">
        <span className="block text-[13.5px] font-medium">
          {event.busy ? `${event.title} · busy` : event.title}
        </span>
        {event.event?.location && (
          <span className="mt-px block text-xs text-stone-500">{event.event.location}</span>
        )}
      </span>
    </>
  )
  const className = cn(
    "-mx-2.5 mt-[3px] flex w-[calc(100%+20px)] gap-2.5 rounded-[7px] px-2.5 py-[7px] text-left",
    selected && "bg-stone-100",
    past && "opacity-45",
  )
  if (event.busy) return <div className={className}>{content}</div>
  return (
    <button
      type="button"
      data-event={event.key}
      aria-pressed={selected}
      onClick={() => onSelect(event.key)}
      onDoubleClick={() => editOnDoubleClick(event)}
      className={cn(
        className,
        "hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400",
      )}
    >
      {content}
    </button>
  )
}

/** The red now line between past and upcoming events. */
function NowLine({ now }: { now: Date }) {
  return (
    <div
      aria-label="Now"
      className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-red-500"
    >
      <span>{formatTime(now)}</span>
      <span className="h-[1.5px] flex-1 bg-red-500" />
    </div>
  )
}

/** A group's or calendar's busy bar with when it's next free or busy. */
function AgendaBusy({ day, stripe, now }: { day: DayKey; stripe: Stripe; now?: Date }) {
  return (
    <div className="mt-2.5 flex items-center gap-3 text-xs text-stone-500">
      <span className="flex w-[92px] flex-none items-center gap-1.5 truncate">
        <span className="size-2 flex-none rounded-[2px]" style={{ background: stripe.color }} />
        <span className="truncate">{stripe.name}</span>
      </span>
      <BusyBar day={day} stripe={stripe} className="h-1 flex-1 rounded-sm" />
      <span className="w-[110px] flex-none text-right">{availability(stripe, now)}</span>
    </div>
  )
}

/** Describe when a calendar or group is next free or busy. */
const availability = (stripe: Stripe, now?: Date) => {
  const from = now ?? new Date(0)
  const current = stripe.intervals.find(i => i.start <= from && i.end > from)
  if (current) return `busy until ${formatTime(current.end)}`
  const next = stripe.intervals.find(i => i.start > from)
  return next ? `free until ${formatTime(next.start)}` : now ? "free for the day" : "free all day"
}

/** Days before the target when the list is placed around it. */
const BEFORE = 7
/** Days in a freshly placed list. */
const COUNT = 42
/** Days added at an end. */
const EXTEND = 21
/** Distance from an end that adds days. */
const LOAD_AHEAD_PX = 600

type Props = ViewProps
