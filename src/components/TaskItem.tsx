import type { SnoozedTask } from "@/data/types"
import { formatDay } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { IconCircle } from "@tabler/icons-react"

/** A snoozed task, styled like a task in the tasks app. */
export function TaskItem(
  /** Component props. */
  { task, size = "small", showSnoozed = false }: Props,
) {
  const since = formatDay(task.snoozedOn, "dayMonth")
  return (
    <div
      title={`${task.title} · Snoozed ${since}`}
      className={cn(
        "flex min-w-0 items-center text-stone-700",
        size === "small" ? "gap-[5px] text-[11.5px] leading-[18px]" : "gap-[9px] text-[13px]",
      )}
    >
      <IconCircle size={size === "small" ? 12 : 14} className="flex-none text-stone-400" />
      <span className="min-w-0 flex-1 truncate">{task.title}</span>
      {showSnoozed && (
        <span className="flex-none text-[11.5px] text-stone-400">snoozed {since}</span>
      )}
    </div>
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
