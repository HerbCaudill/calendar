import { TASK_DRAG_TYPE } from "@/components/constants"
import type { CalendarStore } from "@/data/createCalendarStore"
import type { DayKey } from "@/lib/dates"
import { useState, type DragEvent } from "react"

/** Make an element a drop target that snoozes a dragged task until its day. */
export function useTaskDrop(
  /** The store holding the tasks. */
  store: CalendarStore,
  /** The day the element stands for. */
  day: DayKey,
) {
  const [over, setOver] = useState(false)
  const accepts = (event: DragEvent) => event.dataTransfer.types.includes(TASK_DRAG_TYPE)
  return {
    over,
    handlers: {
      onDragOver: (event: DragEvent) => {
        if (!accepts(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = "move"
        setOver(true)
      },
      onDragLeave: () => setOver(false),
      onDrop: (event: DragEvent) => {
        setOver(false)
        const id = event.dataTransfer.getData(TASK_DRAG_TYPE)
        const task = [...store.getSnapshot().tasksByDay.values()].flat().find(t => t.id === id)
        if (!task || task.day === day) return
        event.preventDefault()
        void store.snoozeTask(task, day)
      },
    },
  }
}
