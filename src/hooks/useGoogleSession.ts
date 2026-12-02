import type { GoogleAuth } from "@/data/google/createGoogleAuth"
import type { GoogleSource } from "@/data/google/createGoogleSource"
import { useEffect, useSyncExternalStore } from "react"

/**
 * Keep a Google session going: check sign-in, then sync every minute and on focus. Each sync tells
 * the store to reload, so a view drawn from the cache catches up.
 */
export function useGoogleSession(
  /** The Google connection, or undefined when running on fixtures. */
  google: Google | undefined,
) {
  const auth = google?.auth
  const status = useSyncExternalStore(
    listener => auth?.subscribe(listener) ?? (() => {}),
    () => auth?.status() ?? "unknown",
  )

  useEffect(() => void auth?.check(), [auth])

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
