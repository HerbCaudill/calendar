import type { ShownEvent } from "@/data/selectDay"
import { contrastingTextColor } from "@/lib/contrastingTextColor"
import { cn } from "@/lib/utils"
import type { CSSProperties } from "react"

/** An all-day event chip in its calendar's color. */
export function AllDayChip(
  /** Component props. */
  {
    event,
    continuesBefore,
    continuesAfter,
    className,
    style,
    onSelect,
    onDoubleClick,
    offscreen,
    solid,
  }: Props,
) {
  const continuation = continuesBefore
    ? continuesAfter
      ? "Continues from earlier and continues later"
      : "Continues from earlier"
    : continuesAfter
      ? "Continues later"
      : undefined
  return (
    <button
      type="button"
      title={`${event.title} · ${event.source}`}
      aria-description={continuation}
      aria-hidden={offscreen || undefined}
      tabIndex={offscreen ? -1 : undefined}
      onClick={onSelect}
      onDoubleClick={onDoubleClick}
      className={cn(
        "pointer-events-auto relative h-[18px] min-w-0 truncate rounded px-1.5 text-left text-[11px] leading-[18px] font-medium focus-visible:outline-2 focus-visible:-outline-offset-2",
        continuesBefore && "rounded-l-none pl-[11px]",
        continuesAfter && "rounded-r-none pr-[11px]",
        className,
      )}
      style={{
        ...style,
        color:
          solid && !event.outlined
            ? contrastingTextColor(event.color)
            : `color-mix(in srgb, ${event.color} 55%, black)`,
      }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-[inherit]"
        style={{
          backgroundColor:
            solid || event.outlined ? event.color : `color-mix(in srgb, ${event.color} 16%, white)`,
          clipPath: continuation
            ? `polygon(${continuesBefore ? "6px 0, 0 50%, 6px 100%" : "0 0, 0 100%"}, ${continuesAfter ? "calc(100% - 6px) 100%, 100% 50%, calc(100% - 6px) 0" : "100% 100%, 100% 0"})`
            : undefined,
        }}
      >
        {event.outlined && (
          <span className="absolute inset-px rounded-[inherit] bg-white [clip-path:inherit]" />
        )}
      </span>
      <span className="relative">{event.title}</span>
    </button>
  )
}

type Props = {
  /** The event. */
  event: ShownEvent
  /** The event starts before this bar. */
  continuesBefore: boolean
  /** The event ends after this bar. */
  continuesAfter: boolean
  /** Spacing within the day columns. */
  className: string
  /** Grid coordinates. */
  style: CSSProperties
  /** Open the event's details. */
  onSelect: () => void
  /** Edit the event if writable. */
  onDoubleClick: () => void
  /** Bars outside the leading viewport stay out of the tab order. */
  offscreen?: boolean
  /** Fill the chip with the full calendar color in month view. */
  solid?: boolean
}
