import type { SnoozedTask } from "@/data/types"
import { formatDay } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { IconCircle } from "@tabler/icons-react"
import { TASK_DRAG_TYPE } from "./constants"

/** A snoozed task, styled like a task in the tasks app: click to open it there, drag it to another day. */
export function TaskItem(
  /** Component props. */
  { task, size = "small", showSnoozed = false }: Props,
) {
  const since = task.snoozedOn && formatDay(task.snoozedOn, "dayMonth")
  const hint = task.movable
    ? "Drag to another day to snooze it until then"
    : "Snoozed with its project"
  return (
    <a
      href={task.url}
      target="_blank"
      rel="noreferrer"
      draggable={task.movable}
      onDragStart={event => {
        event.dataTransfer.setData(TASK_DRAG_TYPE, task.id)
        event.dataTransfer.effectAllowed = "move"
      }}
      title={[task.title, since && `Snoozed ${since}`, hint].filter(Boolean).join(" · ")}
      className={cn(
        "flex min-w-0 items-center rounded text-stone-700 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-stone-400",
        size === "small" ? "gap-[5px] text-[11.5px] leading-[18px]" : "gap-[9px] text-[13px]",
        task.movable && "cursor-grab active:cursor-grabbing",
      )}
    >
      <IconCircle size={size === "small" ? 12 : 14} className="flex-none text-stone-400" />
      <span className="min-w-0 flex-1 truncate">{task.title}</span>
      {showSnoozed && since && (
        <span className="flex-none text-[11.5px] text-stone-400">snoozed {since}</span>
      )}
    </a>
  )
}

type Props = {
  /** The task. */
  task: SnoozedTask
  /** Small for grids, regular for the agenda. */
  size?: "small" | "regular"
  /** Show when it was snoozed. */
  showSnoozed?: boolean
}
