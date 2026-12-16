import { layoutTimed } from "@/data/layoutTimed"
import type { DayItems, ShownEvent } from "@/data/selectDay"
import type { HourWeather } from "@/data/weather/types"
import type { Preview } from "@/hooks/useGridDrag"
import { contrastingTextColor } from "@/lib/contrastingTextColor"
import { formatDay, formatTime, formatTimeRange, hourOf, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { useMemo, type CSSProperties, type PointerEvent } from "react"
import { Dot } from "./Dot"
import { WeatherSpine } from "./WeatherSpine"

/** One day of the hourly grid: events, busy blocks, busy stripes, the now line and any drag preview. */
export function DayColumn(
  /** Component props. */
  {
    day,
    items,
    width,
    hourPx,
    hours,
    phone,
    sun,
    now,
    nowHour,
    selectedKey,
    preview,
    onSelect,
    onDoubleClick,
    onEventPointerDown,
    onEmptyPointerDown,
  }: Props,
) {
  const placed = useMemo(() => layoutTimed(items.timed), [items.timed])
  const narrow = phone && width < 80
  const left = hours?.length === 24 ? 34 : narrow ? 1 : LEFT
  const spacing = narrow ? 3 : 5
  const stripeSpace = Math.min(
    width / 3,
    items.stripes.length * spacing + (items.stripes.length && !narrow ? 4 : 0),
  )
  const usable = width - left - (narrow ? 1 : RIGHT) - stripeSpace
  const y = (date: Date) => Math.min(24, Math.max(0, hourOf(date, day))) * hourPx

  return (
    <div
      role="group"
      aria-label={formatDay(day, "long")}
      onPointerDown={onEmptyPointerDown}
      className="relative flex-none [scroll-snap-align:none_start] border-l border-stone-100 select-none"
      style={{
        width,
        height: 24 * hourPx,
        backgroundImage: [
          `repeating-linear-gradient(to bottom, transparent 0 ${hourPx - 1}px, rgb(120 113 108 / 0.1) ${hourPx - 1}px ${hourPx}px)`,
          sun ? nightShading(sun, hourPx) : "none",
        ].join(","),
      }}
    >
      {hours?.length === 24 && <WeatherSpine hours={hours} />}
      {items.stripes.map((stripe, i) =>
        stripe.intervals.map(interval => (
          <div
            key={`${stripe.id}-${interval.start.getTime()}`}
            title={`${stripe.name} busy ${formatTimeRange(interval.start, interval.end)}`}
            className="absolute w-[3px] rounded-sm"
            style={{
              right:
                (narrow ? 0 : 3) +
                (items.stripes.length - 1 - i) *
                  Math.min(spacing, stripeSpace / items.stripes.length),
              top: y(interval.start) + 1,
              height: Math.max(2, y(interval.end) - y(interval.start) - 2),
              background: stripe.color,
            }}
          />
        )),
      )}

      {placed.map(({ item, column, columns }) => {
        const top = y(item.start)
        const columnWidth = usable / columns
        return (
          <EventBlock
            key={item.key}
            event={item}
            phone={phone}
            past={item.end <= now}
            selected={item.key === selectedKey}
            dragging={item.key === preview?.key}
            onSelect={() => onSelect(item.key)}
            onDoubleClick={() => onDoubleClick(item)}
            onPointerDown={(e, mode) => onEventPointerDown(e, item, mode)}
            style={{
              top: top + 1,
              height: Math.max(18, y(item.end) - top - 2),
              left: left + column * columnWidth,
              width: Math.max(1, columnWidth - 2),
            }}
          />
        )
      })}

      {preview && (
        <div
          aria-hidden
          className="pointer-events-none absolute z-20 overflow-hidden rounded-[5px] border border-stone-400 bg-white/90 px-[7px] py-1 shadow-md"
          style={{
            top: y(preview.start) + 1,
            height: Math.max(18, y(preview.end) - y(preview.start) - 2),
            left,
            width: usable - 1,
            ...(preview.color && eventColors(preview.color)),
          }}
        >
          <div className="truncate text-[11.5px] leading-[14px] font-semibold">{preview.title}</div>
          <div className={cn("text-[10.5px] leading-[14px]", !preview.color && "text-stone-500")}>
            {formatTimeRange(preview.start, preview.end)}
          </div>
        </div>
      )}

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

/** A timed event in its calendar's color, or a hatched busy block. */
function EventBlock({
  event,
  phone,
  past,
  selected,
  dragging,
  style,
  onSelect,
  onDoubleClick,
  onPointerDown,
}: {
  event: ShownEvent
  phone: boolean
  /** Whether the event has ended. */
  past: boolean
  selected: boolean
  dragging: boolean
  style: CSSProperties
  onSelect: () => void
  onDoubleClick: () => void
  onPointerDown: (event: PointerEvent, mode: "move" | "resize") => void
}) {
  const short = (style.height as number) < 35
  const narrow = phone && (style.width as number) < 80
  const full = phone && (style.width as number) > 200
  const time = formatTimeRange(event.start, event.end)
  const label = event.busy ? `${event.title} busy, ${time}` : `${event.title}, ${time}`
  const interactive = !event.busy
  return (
    <div
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={label}
      aria-pressed={interactive ? selected : undefined}
      title={`${label} · ${event.source}`}
      onPointerDown={
        interactive && !phone ? e => onPointerDown(e, "move") : e => e.stopPropagation()
      }
      onClick={interactive && phone ? onSelect : undefined}
      onDoubleClick={interactive ? onDoubleClick : undefined}
      onKeyDown={e => {
        if (interactive && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault()
          onSelect()
        }
      }}
      className={cn(
        "absolute overflow-hidden rounded-[5px] border focus-visible:outline-2 focus-visible:outline-stone-400",
        event.busy
          ? "border-stone-200 bg-[repeating-linear-gradient(135deg,var(--color-stone-100)_0_4px,white_4px_8px)] text-stone-500"
          : "cursor-default border-transparent shadow-[0_1px_2px_rgb(28_25_23/0.05)]",
        selected && "border-stone-500 ring-1 ring-stone-500",
        dragging && "opacity-40",
        short ? "flex items-center gap-[5px] px-1.5" : "px-[7px] py-1",
        narrow && "rounded-[3px] px-px py-0.5",
      )}
      style={event.busy ? style : { ...style, ...eventColors(event.color, past) }}
    >
      {narrow ? (
        <span
          className="block overflow-hidden text-[10px] leading-3 font-semibold wrap-anywhere"
          style={{
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: Math.max(1, Math.floor(((style.height as number) - 6) / 12)),
          }}
        >
          {event.title}
        </span>
      ) : short ? (
        <>
          {event.busy && <Dot color={event.color} />}
          <span
            className={cn(
              "truncate text-[10.5px] font-semibold",
              phone && "text-xs",
              event.busy && "font-medium",
            )}
          >
            {event.title}
          </span>
          {(!phone || full) && (
            <span className="flex-none text-[10px]">{formatTime(event.start)}</span>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center gap-[5px]">
            {event.busy && <Dot color={event.color} />}
            <span
              className={cn(
                "truncate text-[11.5px] leading-[14px] font-semibold",
                full && "text-sm",
                phone &&
                  !full &&
                  (style.height as number) >= 52 &&
                  "line-clamp-2 whitespace-normal",
                event.busy && "font-medium",
              )}
            >
              {event.busy ? `${event.title} · busy` : event.title}
            </span>
          </div>
          <div className={cn("mt-px truncate text-[10.5px] leading-[14px]", full && "text-xs")}>
            {time}
            {(!phone || full) && event.event?.location && ` · ${event.event.location}`}
          </div>
        </>
      )}
      {interactive && !phone && (
        <div
          aria-hidden
          onPointerDown={e => onPointerDown(e, "resize")}
          className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize"
        />
      )}
    </div>
  )
}

/** Use the calendar color as the fill and keep event text readable. */
function eventColors(
  /** Calendar or group color in hex. */
  color: string,
  /** Whether to lighten the fill for a finished event. */
  past = false,
): CSSProperties {
  // This much white keeps black text readable even with the darkest calendar color.
  if (past) return { backgroundColor: `color-mix(in srgb, ${color} 35%, white)`, color: "#000" }
  return { backgroundColor: color, color: contrastingTextColor(color) }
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
  /** Show the narrow touch layout. */
  phone: boolean
  /** Align the forecast with the hours in phone Day. */
  hours?: HourWeather[]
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
  /** Current time, used to fade finished events. */
  now: Date
  /** The current hour, on today's column only. */
  nowHour?: number
  /** The selected event's key. */
  selectedKey: string | null
  /** Where a drag would put an event on this day. */
  preview?: Preview
  /** Select an event from the keyboard. */
  onSelect: (key: string) => void
  /** Open a writable event for editing. */
  onDoubleClick: (event: ShownEvent) => void
  /** Start dragging an event or its bottom edge. */
  onEventPointerDown: (event: PointerEvent, shown: ShownEvent, mode: "move" | "resize") => void
  /** Start sweeping out a new event. */
  onEmptyPointerDown: (event: PointerEvent<HTMLElement>) => void
}
