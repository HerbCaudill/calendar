import type { ShownEvent } from "@/data/selectDay"
import { useEditing } from "./useEditing"

/** Open a writable event in the editor and clear its selection. */
export function useDoubleClickEdit(
  /** Clear the details shown by the first click. */
  deselect: () => void,
) {
  const editing = useEditing()
  return (
    /** The clicked calendar item. */
    { event }: ShownEvent,
  ) => {
    if (!event || !editing.canEdit(event)) return
    deselect()
    editing.edit(event)
  }
}
