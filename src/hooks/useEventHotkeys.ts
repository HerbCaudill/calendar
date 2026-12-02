import { useEditing } from "@/hooks/useEditing"
import type { CalendarEvent } from "@/data/types"
import { useHotkeys } from "./useHotkeys"

/** Keys for the selected event: edit, delete, join its call and close it. */
export function useEventHotkeys(
  /** The selected event, if any. */
  event: CalendarEvent | undefined,
  /** Deselect it. */
  onClose: () => void,
) {
  const editing = useEditing()
  const editable = event ? editing.canEdit(event) : false
  useHotkeys(
    event
      ? {
          Escape: onClose,
          "mod+j": () => {
            if (event.conferenceUrl) window.open(event.conferenceUrl, "_blank", "noopener")
          },
          ...(editable && {
            e: () => editing.edit(event),
            Delete: () => editing.remove(event),
            Backspace: () => editing.remove(event),
          }),
        }
      : {},
  )
}
