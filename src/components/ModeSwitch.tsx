import type { DisplayMode } from "@/data/types"
import { cn } from "@/lib/utils"
import { displayModes } from "./constants"

/** Three radio buttons for a group's visibility, operable with arrow keys. */
export function ModeSwitch(
  /** Component props. */
  { name, mode, onChange }: Props,
) {
  return (
    <span
      role="radiogroup"
      aria-label={`${name} display`}
      className="flex gap-px rounded-md bg-stone-100 p-0.5"
    >
      {modes.map(value => {
        const { label, Icon } = displayModes[value]
        return (
          <label key={value} title={label} className="relative flex">
            <input
              type="radio"
              name={`mode-${name}`}
              value={value}
              checked={mode === value}
              onChange={() => onChange(value)}
              aria-label={label}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex h-[18px] w-[22px] cursor-pointer items-center justify-center rounded peer-focus-visible:outline-2 peer-focus-visible:outline-stone-400",
                mode === value
                  ? "bg-white text-stone-900 shadow-sm"
                  : "text-stone-400 hover:text-stone-600",
              )}
            >
              <Icon size={13} stroke={value === "busy" ? 3 : 2} />
            </span>
          </label>
        )
      })}
    </span>
  )
}

const modes = ["hidden", "busy", "detailed"] as const

type Props = {
  /** Group name, for labels. */
  name: string
  /** Current mode. */
  mode: DisplayMode
  /** Called with the new mode. */
  onChange: (mode: DisplayMode) => void
}
