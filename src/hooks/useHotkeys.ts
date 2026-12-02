import { useEffect, useRef } from "react"

/** Run handlers for key combinations such as `t`, `ArrowLeft` or `mod+/`, outside text fields and dialogs. */
export function useHotkeys(
  /** Handlers by key combination; `mod` is ⌘ on Mac and Ctrl elsewhere. */
  bindings: Record<string, (event: KeyboardEvent) => void>,
) {
  const latest = useRef(bindings)
  latest.current = bindings
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isEditable(event.target)) return
      if (document.querySelector("dialog[open]")) return
      const combo = Object.keys(latest.current).find(c => matches(event, c))
      if (!combo) return
      event.preventDefault()
      latest.current[combo](event)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])
}

/** Whether a key event is exactly a combination, so `t` doesn't fire on ⌘T. */
const matches = (event: KeyboardEvent, combo: string) => {
  const parts = combo.split("+")
  const key = parts.at(-1)!
  const mod = parts.includes("mod")
  const shift = parts.includes("shift")
  const modPressed = isMac ? event.metaKey : event.ctrlKey
  const otherMod = isMac ? event.ctrlKey : event.metaKey
  if (mod !== modPressed || otherMod || event.altKey) return false
  // Shifted symbols like `?` arrive with shiftKey set, so only letters and named keys check it.
  if (key.length === 1 && /[a-z]/.test(key) && shift !== event.shiftKey) return false
  return event.key.toLowerCase() === key.toLowerCase()
}

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
