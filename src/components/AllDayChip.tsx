import type { ShownEvent } from "@/data/selectDay"

/** An all-day event as a tinted chip in its calendar's color. */
export function AllDayChip(
  /** Component props. */
  { event }: Props,
) {
  return (
    <div
      title={`${event.title} · ${event.source}`}
      className="truncate rounded px-1.5 text-[11px] leading-[18px] font-medium"
      style={{
        background: `color-mix(in srgb, ${event.color} 16%, white)`,
        color: `color-mix(in srgb, ${event.color} 55%, black)`,
      }}
    >
      {event.title}
    </div>
  )
}

type Props = {
  /** The event. */
  event: ShownEvent
}
