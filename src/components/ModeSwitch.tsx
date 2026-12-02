import type { DisplayMode } from "@/data/types"
import { cn } from "@/lib/utils"
import { IconEye, IconEyeOff, IconMinusVertical } from "@tabler/icons-react"

/** Three radio buttons for hidden, busy and detailed, operable with arrow keys. */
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
      {modes.map(({ value, label, Icon }) => (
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
      ))}
    </span>
  )
}

const modes = [
  { value: "hidden", label: "Hidden", Icon: IconEyeOff },
  { value: "busy", label: "Busy times only", Icon: IconMinusVertical },
  { value: "detailed", label: "Events", Icon: IconEye },
] as const

type Props = {
  /** Calendar or group name, for labels. */
  name: string
  /** Current mode. */
  mode: DisplayMode
  /** Called with the new mode. */
  onChange: (mode: DisplayMode) => void
}
