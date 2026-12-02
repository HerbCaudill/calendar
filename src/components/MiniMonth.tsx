import type { View } from "@/hooks/useSettings"
import { addDays, daysBetween, formatDay, startOfWeek, toDayKey, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"
import { useState } from "react"

/** A small month for jumping to a day, with the visible days highlighted. */
export function MiniMonth(
  /** Component props. */
  { today, focus, view, onSelectDay }: Props,
) {
  const [offset, setOffset] = useState({ focus, months: 0 })
  // Follow the main view: reset paging whenever its focus changes.
  const months = offset.focus === focus ? offset.months : 0
  const [year, month] = focus.split("-").map(Number)
  const first = toDayKey(new Date(year, month - 1 + months, 1))
  const gridStart = startOfWeek(first, 0)
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const highlighted = (day: DayKey) =>
    view === "week"
      ? startOfWeek(day, 0) === startOfWeek(focus, 0)
      : view === "day"
        ? day === focus
        : false

  return (
    <div className="px-4 pt-4">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-[13px] font-semibold">{formatDay(first, "monthYear")}</h2>
        <span className="flex gap-1.5">
          {([-1, 1] as const).map(direction => (
            <button
              key={direction}
              type="button"
              aria-label={direction < 0 ? "Previous month" : "Next month"}
              onClick={() => setOffset({ focus, months: months + direction })}
              className="rounded text-stone-500 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400"
            >
              {direction < 0 ? <IconChevronLeft size={15} /> : <IconChevronRight size={15} />}
            </button>
          ))}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-7 text-center">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="pb-1 text-[10px] text-stone-400">
            {d}
          </span>
        ))}
        {days.map(day => {
          const isToday = day === today
          const inMonth = day.slice(0, 7) === first.slice(0, 7)
          const weekday = daysBetween(startOfWeek(day, 0), day)
          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(day)}
              aria-label={formatDay(day, "long")}
              aria-current={isToday ? "date" : undefined}
              className={cn(
                "flex h-[22px] items-center justify-center text-[11px] focus-visible:outline-2 focus-visible:outline-stone-400",
                highlighted(day) && "bg-stone-100",
                highlighted(day) && (view === "day" || weekday === 0) && "rounded-l-md",
                highlighted(day) && (view === "day" || weekday === 6) && "rounded-r-md",
                inMonth ? "text-stone-700" : "text-stone-300",
              )}
            >
              <span
                className={cn(
                  "flex size-[22px] items-center justify-center rounded-full",
                  isToday ? "bg-stone-900 font-semibold text-white" : "hover:bg-stone-200",
                )}
              >
                {Number(day.slice(8))}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

type Props = {
  /** Today. */
  today: DayKey
  /** The main view's focus day. */
  focus: DayKey
  /** The main view, which decides what to highlight. */
  view: View
  /** Jump the main view to a day. */
  onSelectDay: (day: DayKey) => void
}
