import { layoutTimed } from "@/data/layoutTimed"
import type { DayItems, ShownEvent } from "@/data/selectDay"
import { formatDay, formatTime, formatTimeRange, hourOf, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { useMemo, type CSSProperties } from "react"
import { Dot } from "./Dot"

/** One day of the hourly grid: events, busy blocks, busy stripes and the now line. */
export function DayColumn(
  /** Component props. */
  { day, items, width, hourPx, sun, nowHour }: Props,
) {
  const placed = useMemo(() => layoutTimed(items.timed), [items.timed])
  const stripeSpace = items.stripes.length ? items.stripes.length * 5 + 4 : 0
  const usable = width - LEFT - RIGHT - stripeSpace
  const y = (date: Date) => Math.min(24, Math.max(0, hourOf(date, day))) * hourPx

  return (
    <div
      role="group"
      aria-label={formatDay(day, "long")}
      className="relative flex-none snap-start border-l border-stone-100"
      style={{
        width,
        height: 24 * hourPx,
        backgroundImage: [
          `repeating-linear-gradient(to bottom, transparent 0 ${hourPx - 1}px, rgb(120 113 108 / 0.1) ${hourPx - 1}px ${hourPx}px)`,
          sun ? nightShading(sun, hourPx) : "none",
        ].join(","),
      }}
    >
      {items.stripes.map((stripe, i) =>
        stripe.intervals.map(interval => (
          <div
            key={`${stripe.id}-${interval.start.getTime()}`}
            title={`${stripe.name} busy ${formatTimeRange(interval.start, interval.end)}`}
            className="absolute w-[3px] rounded-sm"
            style={{
              right: 3 + (items.stripes.length - 1 - i) * 5,
              top: y(interval.start) + 1,
              height: Math.max(2, y(interval.end) - y(interval.start) - 2),
              background: stripe.color,
            }}
          />
        )),
      )}

      {placed.map(({ item, column, columns }) => {
        const top = y(item.start)
        const height = Math.max(18, y(item.end) - top - 2)
        const columnWidth = usable / columns
        return (
          <EventBlock
            key={item.key}
            event={item}
            style={{
              top: top + 1,
              height,
              left: LEFT + column * columnWidth,
              width: columnWidth - 1,
            }}
          />
        )
      })}

      {nowHour !== undefined && (
        <div
          aria-label="Now"
          className="pointer-events-none absolute inset-x-0 z-10"
          style={{ top: nowHour * hourPx - 1 }}
        >
          <div className="absolute -top-[3px] -left-1 size-2 rounded-full bg-red-500" />
          <div className="h-0.5 bg-red-500" />
        </div>
      )}
    </div>
  )
}

/** A timed event as a white card with its calendar's dot, or a hatched busy block. */
function EventBlock({ event, style }: { event: ShownEvent; style: CSSProperties }) {
  const short = (style.height as number) < 30
  const time = formatTimeRange(event.start, event.end)
  const label = event.busy ? `${event.title} busy, ${time}` : `${event.title}, ${time}`
  return (
    <div
      aria-label={label}
      title={`${label} · ${event.source}`}
      className={cn(
        "absolute overflow-hidden rounded-[5px] border",
        event.busy
          ? "border-stone-200 bg-[repeating-linear-gradient(135deg,var(--color-stone-100)_0_4px,white_4px_8px)] text-stone-500"
          : "border-stone-200 bg-white shadow-[0_1px_2px_rgb(28_25_23/0.05)]",
        short ? "flex items-center gap-[5px] px-1.5" : "px-[7px] py-1",
      )}
      style={style}
    >
      {short ? (
        <>
          <Dot color={event.color} />
          <span className={cn("truncate text-[10.5px] font-semibold", event.busy && "font-medium")}>
            {event.title}
          </span>
          <span className="flex-none text-[10px] text-stone-500">{formatTime(event.start)}</span>
        </>
      ) : (
        <>
          <div className="flex items-center gap-[5px]">
            <Dot color={event.color} />
            <span
              className={cn(
                "truncate text-[11.5px] leading-[14px] font-semibold",
                event.busy && "font-medium",
              )}
            >
              {event.busy ? `${event.title} · busy` : event.title}
            </span>
          </div>
          <div className="mt-px truncate text-[10.5px] leading-[14px] text-stone-500">
            {time}
            {event.event?.location && ` · ${event.event.location}`}
          </div>
        </>
      )}
    </div>
  )
}

/** Shade the hours before sunrise and after sunset, fading over an hour at each. */
const nightShading = ({ sunrise, sunset }: Sun, hourPx: number) => {
  const night = "var(--color-stone-100)"
  const at = (hour: number) => `${hour * hourPx}px`
  return `linear-gradient(to bottom, ${night} ${at(sunrise - 0.5)}, white ${at(sunrise + 0.5)}, white ${at(sunset - 0.5)}, ${night} ${at(sunset + 0.5)})`
}

/** Gap at the column's left edge. */
const LEFT = 4
/** Gap at the column's right edge, before any busy stripes. */
const RIGHT = 6

/** Sunrise and sunset in hours after midnight. */
type Sun = { sunrise: number; sunset: number }

type Props = {
  /** The day. */
  day: DayKey
  /** What it shows. */
  items: DayItems
  /** Column width. */
  width: number
  /** Height of one hour. */
  hourPx: number
  /** Sunrise and sunset in hours, or null in polar day or night. */
  sun: Sun | null
  /** The current hour, on today's column only. */
  nowHour?: number
}
