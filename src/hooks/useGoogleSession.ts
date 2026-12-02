import type { CalendarStore } from "@/data/createCalendarStore"
import type { GoogleAuth } from "@/data/google/createGoogleAuth"
import type { GoogleSource } from "@/data/google/createGoogleSource"
import { useEffect, useSyncExternalStore } from "react"

/** Keep a Google session going: reload after sign-in, sync every minute and on focus, renew tokens on interaction. */
export function useGoogleSession(
  /** The Google connection, or undefined when running on fixtures. */
  google: Google | undefined,
  /** The store to reload after signing in. */
  store: CalendarStore,
) {
  const auth = google?.auth
  const signedIn = useSyncExternalStore(
    listener => auth?.subscribe(listener) ?? (() => {}),
    () => auth?.isSignedIn() ?? false,
  )

  useEffect(() => {
    if (signedIn) void store.reload()
  }, [signedIn, store])

  useEffect(() => {
    if (!google || !signedIn) return
    const sync = () => void google.source.sync().catch(() => {})
    const timer = setInterval(sync, 60_000)
    window.addEventListener("focus", sync)
    return () => {
      clearInterval(timer)
      window.removeEventListener("focus", sync)
    }
  }, [google, signedIn])

  // Browsers allow Google's popup only during a click or key press.
  useEffect(() => {
    if (!auth) return
    const renew = () => auth.renewIfDue()
    window.addEventListener("pointerdown", renew, true)
    window.addEventListener("keydown", renew, true)
    return () => {
      window.removeEventListener("pointerdown", renew, true)
      window.removeEventListener("keydown", renew, true)
    }
  }, [auth])

  return { signedIn, signIn: () => auth?.signIn().catch(() => {}) }
}

/** The Google connection. */
export type Google = {
  /** Sign-in session. */
  auth: GoogleAuth
  /** Calendar source with background sync. */
  source: GoogleSource
}
