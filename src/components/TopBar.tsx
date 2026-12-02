import { IconCalendar, IconKeyboard } from "@tabler/icons-react"
import { Kbd } from "./Kbd"

/** The immobile top bar. */
export function TopBar(
  /** Component props. */
  { onShowShortcuts }: Props,
) {
  return (
    <header className="app-header h-[50px] gap-3 border-stone-200 px-4 py-0">
      <span className="flex size-6 items-center justify-center rounded-md bg-stone-900">
        <IconCalendar size={15} className="text-white" stroke={2} />
      </span>
      <span className="text-sm font-semibold">Calendar</span>
      <span className="flex-1" />
      <button
        type="button"
        onClick={onShowShortcuts}
        title="Keyboard shortcuts"
        aria-label="Keyboard shortcuts"
        className="hide-on-touch flex items-center gap-1.5 rounded-md px-1.5 py-1 text-stone-500 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400"
      >
        <IconKeyboard size={17} stroke={2} />
        <Kbd>⌘/</Kbd>
      </button>
    </header>
  )
}

type Props = {
  /** Open the keyboard reference. */
  onShowShortcuts: () => void
}
