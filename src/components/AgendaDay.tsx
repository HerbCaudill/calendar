import type { CalendarStore } from "@/data/createCalendarStore"
import type { DayItems, ShownEvent, Stripe } from "@/data/selectDay"
import { dayExtremes } from "@/data/weather/dayExtremes"
import { useDoubleClickEdit } from "@/hooks/useDoubleClickEdit"
import { useTaskDrop } from "@/hooks/useTaskDrop"
import { formatDay, formatTime, formatTimeRange, hourOf, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { useState } from "react"
import { BusyBar } from "./BusyBar"
import { Dot } from "./Dot"
import { eventColors } from "./eventColors"
import { TaskItem } from "./TaskItem"
import { WeatherStrip } from "./WeatherStrip"
import { WeatherSummary } from "./WeatherSummary"
import type { PhoneControls } from "./types"

/** A day's heading, tasks, events with a now line, and busy bars. */
export function AgendaDay(
  /** Component props. */
  { mobile, day, items, today, now, selectedKey, onSelect, store }: Props,
) {
  const drop = useTaskDrop(store, day)
  const [expanded, setExpanded] = useState(false)
  const hours = mobile?.weather.get(day)
  const extremes = hours?.length === 24 ? dayExtremes(hours) : undefined
  const isToday = day === today
  const events = [...items.allDay, ...items.timed]
  const nowIndex = isToday ? events.findIndex(event => !event.allDay && event.start > now) : -1
  const empty = !events.length && !items.tasks.length

  return (
    <section
      data-day={day}
      aria-label={formatDay(day, "long")}
      {...drop.handlers}
      className={cn("rounded-md pt-6", mobile && "pt-2", drop.over && "bg-stone-100")}
    >
      {mobile ? (
        <>
          <div className="flex min-h-11 items-center justify-between gap-1">
            <h2
              aria-label={formatDay(day, "long")}
              className="text-[17px] font-semibold max-[359px]:text-[15px]"
            >
              <button
                type="button"
                aria-label={`Open ${formatDay(day, "long")} in Day`}
                className="min-h-11 text-left"
                onClick={() => mobile.onDay(day)}
              >
                {formatDay(day, "long")}
              </button>
            </h2>
            {hours?.length === 24 && <WeatherSummary hours={hours} showLow />}
          </div>
          {extremes && (
            <WeatherStrip
              compact
              day={day}
              hours={hours}
              width={280}
              nowHour={isToday ? hourOf(now, day) : undefined}
              focusable
              expanded={expanded}
              temperatureRange={{ low: extremes.low.temperature, high: extremes.high.temperature }}
              onToggle={() => setExpanded(!expanded)}
            />
          )}
        </>
      ) : (
        <h2 className="flex items-center gap-2.5 border-b border-stone-200 pb-2">
          <span className="text-[17px] font-semibold">{formatDay(day, "long")}</span>
          {isToday && (
            <span className="rounded bg-stone-900 px-1.5 text-[11px] font-semibold text-white">
              Today
            </span>
          )}
        </h2>
      )}
      {items.tasks.length > 0 && (
        <div className="mt-2 flex flex-col gap-2">
          {items.tasks.map(task => (
            <TaskItem key={task.id} task={task} size="regular" showSnoozed={!mobile} />
          ))}
        </div>
      )}
      {empty && <p className="mt-2 text-[13px] text-stone-400">Nothing scheduled</p>}
      <div className="mt-1">
        {events.map((event, i) => (
          <div key={event.key}>
            {i === nowIndex && <NowLine now={now} />}
            <AgendaEvent
              phone={!!mobile}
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
  phone,
  event,
  past,
  selected,
  onSelect,
}: {
  event: ShownEvent
  phone: boolean
  past: boolean
  selected: boolean
  onSelect: (key: string | null) => void
}) {
  const editOnDoubleClick = useDoubleClickEdit(() => onSelect(null))
  const content = (
    <>
      {phone ? (
        <>
          <span className="w-11 shrink-0 text-sm tabular-nums">
            {event.allDay ? (
              "All day"
            ) : (
              <>
                {formatTime(event.start)}
                <span className="block text-xs text-stone-500">{formatTime(event.end)}</span>
              </>
            )}
          </span>
          <span
            className={cn("w-1 shrink-0 self-stretch rounded-sm", event.outlined && "border")}
            style={eventColors(event.color, event.outlined)}
          />
        </>
      ) : (
        <>
          <span className="w-[92px] flex-none pt-px text-[12.5px] text-stone-500 tabular-nums">
            {event.allDay ? "All day" : formatTimeRange(event.start, event.end)}
          </span>
          <span className="mt-1.5 flex">
            <Dot color={event.color} size={7} outlined={event.outlined} />
          </span>
        </>
      )}
      <span className="-mt-px min-w-0 flex-1">
        <span
          className={cn(
            "block text-[13.5px] font-medium",
            phone && "text-[15px] [overflow-wrap:anywhere]",
          )}
        >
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
    phone && "min-h-12 items-center",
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

type Props = {
  /** Phone heading navigation and forecast. */
  mobile?: PhoneControls
  /** Date to display. */
  day: DayKey
  /** Filtered schedule for this date. */
  items: DayItems
  /** Today's date. */
  today: DayKey
  /** Time for the now line. */
  now: Date
  /** Event being inspected. */
  selectedKey: string | null
  /** Open or close event details. */
  onSelect: (key: string | null) => void
  /** Handles task drops. */
  store: CalendarStore
}
