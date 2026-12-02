import { cn } from "@/lib/utils"

/** Show a key cap, with ⌘ written as Ctrl off the Mac. */
export function Kbd(
  /** Component props. */
  { children, dark = false, className }: Props,
) {
  return (
    <kbd
      className={cn(
        "hide-on-touch inline-block min-w-[18px] rounded px-1 text-center font-sans text-[11px] leading-[18px] font-medium",
        dark ? "bg-stone-700 text-stone-200" : "bg-stone-200 text-stone-600",
        className,
      )}
    >
      {isMac ? children : children.replace("⌘", "Ctrl ")}
    </kbd>
  )
}

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

type Props = {
  /** The key, such as `T` or `⌘/`. */
  children: string
  /** Light text on a dark button. */
  dark?: boolean
  /** Extra classes. */
  className?: string
}
