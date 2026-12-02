import type { View } from "@/hooks/useSettings"
import { addDays, formatDay, isoWeek, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { IconChevronLeft, IconChevronRight, IconPlus } from "@tabler/icons-react"
import { Kbd } from "./Kbd"

/** The title, today and paging controls, and view switcher above the current view. */
export function ViewHeader(
  /** Component props. */
  { view, focus, onToday, onStep, onViewChange, onNewEvent }: Props,
) {
  const { title, subtitle } = titles(view, focus)
  const unit = { day: "day", week: "week", month: "month", agenda: "day" }[view]
  return (
    <div className="flex h-[50px] flex-none items-center gap-3 border-b border-stone-200 px-4">
      <h1 className="text-[15px] font-semibold">{title}</h1>
      {subtitle && <span className="text-[13px] text-stone-500">{subtitle}</span>}
      <button
        type="button"
        onClick={onToday}
        className="ml-2 flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[13px] text-stone-600 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400"
      >
        Today <Kbd>T</Kbd>
      </button>
      <span className="flex gap-0.5">
        {([-1, 1] as const).map(direction => (
          <button
            key={direction}
            type="button"
            onClick={() => onStep(direction)}
            title={`${direction < 0 ? "Previous" : "Next"} ${unit} (${direction < 0 ? "P or ←" : "N or →"})`}
            aria-label={`${direction < 0 ? "Previous" : "Next"} ${unit}`}
            className="rounded-md p-0.5 text-stone-500 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400"
          >
            {direction < 0 ? <IconChevronLeft size={17} /> : <IconChevronRight size={17} />}
          </button>
        ))}
      </span>
      <span className="flex-1" />
      <div
        role="group"
        aria-label="View"
        className="flex rounded-[9px] bg-stone-100 p-[3px] text-[13px]"
      >
        {views.map(([name, key]) => {
          const active = name.toLowerCase() === view
          return (
            <button
              key={name}
              type="button"
              aria-pressed={active}
              onClick={() => onViewChange(name.toLowerCase() as View)}
              className={cn(
                "flex items-center gap-1.5 rounded-[7px] px-2.5 py-[3px] focus-visible:outline-2 focus-visible:outline-stone-400",
                active
                  ? "bg-white font-medium text-stone-900 shadow-sm"
                  : "text-stone-500 hover:text-stone-800",
              )}
            >
              {name}
              {!active && <Kbd>{key}</Kbd>}
            </button>
          )
        })}
      </div>
      <button
        type="button"
        onClick={onNewEvent}
        className="flex items-center gap-1.5 rounded-lg bg-stone-900 py-[5px] pr-2.5 pl-2 text-[13px] font-medium text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-400"
      >
        <IconPlus size={15} />
        New event
        <Kbd dark>C</Kbd>
      </button>
    </div>
  )
}

/** Work out the header text from the view and the day at its leading edge. */
const titles = (view: View, focus: DayKey) => {
  if (view === "week") {
    // The middle day names the month that holds most of the columns.
    const middle = addDays(focus, 3)
    // Advancing one day maps a Sunday start to its ISO Monday.
    return { title: formatDay(middle, "monthYear"), subtitle: `Week ${isoWeek(addDays(focus, 1))}` }
  }
  if (view === "day") return { title: formatDay(focus, "long"), subtitle: focus.slice(0, 4) }
  if (view === "month") return { title: formatDay(focus, "monthYear"), subtitle: "" }
  return { title: "Agenda", subtitle: formatDay(focus, "monthYear") }
}

const views = [
  ["Day", "D"],
  ["Week", "W"],
  ["Month", "M"],
  ["Agenda", "A"],
] as const

type Props = {
  /** The current view. */
  view: View
  /** The day the view is focused on. */
  focus: DayKey
  /** Go to today. */
  onToday: () => void
  /** Page back or forward. */
  onStep: (direction: 1 | -1) => void
  /** Switch view. */
  onViewChange: (view: View) => void
  /** Open the editor for a new event. */
  onNewEvent: () => void
}
