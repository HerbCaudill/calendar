import type { DisplayMode } from "@/data/types"
import { displayModes } from "./constants"

/** Advance a pinned calendar to its next visibility mode. */
export function CalendarModeButton(
  /** Component props. */
  { name, mode, onChange }: Props,
) {
  const { label, Icon, next } = displayModes[mode] ?? displayModes.detailed
  const action = `${name}: ${label}. Switch to ${displayModes[next].label}`

  return (
    <button
      type="button"
      aria-label={action}
      aria-keyshortcuts="ContextMenu Shift+F10"
      title={action}
      onClick={() => onChange(next)}
      className="flex h-full w-7 flex-none items-center justify-center rounded bg-white text-stone-500 group-focus-within/row:opacity-100 group-hover/row:opacity-100 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-400 pointer-coarse:w-11 [@media(hover:hover)]:absolute [@media(hover:hover)]:right-0 [@media(hover:hover)]:opacity-0"
    >
      <Icon size={15} stroke={mode === "busy" ? 3 : 2} aria-hidden />
    </button>
  )
}

type Props = {
  /** Calendar name. */
  name: string
  /** Current visibility mode. */
  mode: DisplayMode
  /** Apply the next visibility mode. */
  onChange: (mode: DisplayMode) => void
}
