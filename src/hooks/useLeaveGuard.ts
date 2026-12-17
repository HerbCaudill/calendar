import { useEffect } from "react"

/**
 * Hold back leaving the page while `held` is true. Closing a tab asks first, and a quiet app update
 * waits, because both check the same `beforeunload` event.
 */
export function useLeaveGuard(
  /** Whether leaving now would lose unsaved work. */
  held: boolean,
) {
  useEffect(() => {
    if (!held) return
    const hold = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", hold)
    return () => window.removeEventListener("beforeunload", hold)
  }, [held])
}
