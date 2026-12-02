import type { CalendarStore } from "@/data/createCalendarStore"
import type { GoogleAuth } from "@/data/google/createGoogleAuth"
import type { GoogleSource } from "@/data/google/createGoogleSource"
import { useEffect, useSyncExternalStore } from "react"

/** Keep a Google session going: check sign-in, reload once signed in, and sync every minute and on focus. */
export function useGoogleSession(
  /** The Google connection, or undefined when running on fixtures. */
  google: Google | undefined,
  /** The store to reload after signing in. */
  store: CalendarStore,
) {
  const auth = google?.auth
  const status = useSyncExternalStore(
    listener => auth?.subscribe(listener) ?? (() => {}),
    () => auth?.status() ?? "unknown",
  )

  useEffect(() => void auth?.check(), [auth])

  useEffect(() => {
    if (status === "signedIn") void store.reload()
  }, [status, store])

  useEffect(() => {
    if (!google || status !== "signedIn") return
    const sync = () => void google.source.sync().catch(() => {})
    // Catch up straight away; the cache may be from days ago.
    sync()
    const timer = setInterval(sync, 60_000)
    window.addEventListener("focus", sync)
    return () => {
      clearInterval(timer)
      window.removeEventListener("focus", sync)
    }
  }, [google, status])

  return { status, signIn: () => auth?.signIn() }
}

/** The Google connection. */
export type Google = {
  /** Sign-in session. */
  auth: GoogleAuth
  /** Calendar source with background sync. */
  source: GoogleSource
}
