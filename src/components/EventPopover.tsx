import type { ShownEvent } from "@/data/selectDay"
import { usePhoneLayout } from "@/hooks/usePhoneLayout"
import { cn } from "@/lib/utils"
import { EventDetail } from "./EventDetail"
import { Modal } from "./Modal"

/** Float the selected event's details over a calendar grid. */
export function EventPopover(
  /** Component props. */
  { event, onClose, left, bottom }: Props,
) {
  if (usePhoneLayout())
    return (
      <Modal title={event.title} sheet onClose={onClose}>
        <EventDetail event={event} onClose={onClose} />
      </Modal>
    )
  return (
    <div
      className={cn(
        "absolute z-30 max-h-[calc(100%-1.5rem)] w-[360px] max-w-[calc(100%-2rem)] overflow-y-auto rounded-[10px] shadow-[0_8px_30px_rgb(28_25_23/0.14)]",
        left ? "left-4" : "right-4",
        bottom ? "bottom-3" : "top-3",
      )}
    >
      <EventDetail event={event} onClose={onClose} />
    </div>
  )
}

type Props = {
  /** Event to show. */
  event: ShownEvent
  /** Close the details. */
  onClose: () => void
  /** Place the details at the left edge so they don't cover the selected item. */
  left?: boolean
  /** Place the details at the bottom edge so they don't cover the selected item. */
  bottom?: boolean
}
