import type { ShownEvent } from "@/data/selectDay"

/** An all-day event as a tinted chip in its calendar's color. */
export function AllDayChip(
  /** Component props. */
  { event, onClick, onDoubleClick }: Props,
) {
  return (
    <button
      type="button"
      title={`${event.title} · ${event.source}`}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className="truncate rounded px-1.5 text-left text-[11px] leading-[18px] font-medium focus-visible:outline-2 focus-visible:outline-stone-400"
      style={{
        background: `color-mix(in srgb, ${event.color} 16%, white)`,
        color: `color-mix(in srgb, ${event.color} 55%, black)`,
      }}
    >
      {event.title}
    </button>
  )
}

type Props = {
  /** The event. */
  event: ShownEvent
  /** Show the event's details. */
  onClick: () => void
  /** Edit the event if writable. */
  onDoubleClick: () => void
}
