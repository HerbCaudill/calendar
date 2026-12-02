import { SignInRequired } from "./SignInRequired"

/**
 * Sign in to Google through the local API, which keeps a refresh token, so the page gets fresh
 * access tokens without popups. Signing in is a full-page visit to Google and back.
 */
export function createGoogleAuth() {
  let token: { token: string; expiresAt: number } | null = null
  let status: Status = "unknown"
  let pending: Promise<string> | null = null
  const listeners = new Set<() => void>()

  const setStatus = (next: Status) => {
    if (next === status) return
    status = next
    for (const listener of listeners) listener()
  }

  /** Ask the local API for a current token. */
  const fetchToken = async () => {
    const response = await fetch("/api/google/token")
    if (response.status === 401 || response.status === 503) {
      token = null
      setStatus("signedOut")
      throw new SignInRequired()
    }
    if (!response.ok) throw new Error(`Couldn't get a Google token (${response.status})`)
    token = await response.json()
    setStatus("signedIn")
    return token!.token
  }

  /** Get a current token, sharing one request between callers that ask at the same time. */
  const getToken = async () => {
    if (token && token.expiresAt > Date.now() + 60_000) return token.token
    pending ??= fetchToken().finally(() => (pending = null))
    return pending
  }

  return {
    /** Whether Herb is signed in, or "unknown" until the first check. */
    status: () => status,

    /** Check the sign-in state. */
    check: () =>
      getToken().then(
        () => {},
        () => {},
      ),

    /** Go to Google to sign in; the page comes back signed in. */
    signIn() {
      location.assign("/api/google/login")
    },

    /** Get a current access token for an API request. */
    getToken,

    /** Listen for sign-in changes; returns an unsubscribe function. */
    subscribe(
      /** Called after each change. */
      listener: () => void,
    ) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

/** Whether Herb is signed in. */
type Status = "unknown" | "signedIn" | "signedOut"

/** A Google sign-in session. */
export type GoogleAuth = ReturnType<typeof createGoogleAuth>
