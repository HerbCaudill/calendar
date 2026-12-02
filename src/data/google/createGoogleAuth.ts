import { SignInRequired } from "./SignInRequired"

/**
 * Sign in to Google with Google Identity Services' browser token flow. There is no refresh token
 * in this flow: access tokens last an hour, and getting a new one opens Google's popup, which
 * browsers allow only during a click or key press. Once Herb has granted access, the popup
 * closes by itself, so the app renews the token on his next click or key press as expiry nears.
 */
export function createGoogleAuth(
  /** The web OAuth client ID. */
  clientId: string,
) {
  let token = readToken()
  let client: TokenClient | undefined
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach(listener => listener())
  const loaded = loadScript()

  const isValid = () => token !== null && token.expiresAt > Date.now() + 60_000

  /** Ask Google for a token; must be called during a click or key press. */
  const request = (prompt: "" | "consent") =>
    new Promise<void>((resolve, reject) => {
      const oauth2 = window.google?.accounts.oauth2
      if (!oauth2) return reject(new Error("Google sign-in hasn't loaded yet"))
      client ??= oauth2.initTokenClient({ client_id: clientId, scope: SCOPE, callback: () => {} })
      client.callback = response => {
        if (response.error || !response.access_token) return reject(new Error(response.error))
        token = {
          value: response.access_token,
          expiresAt: Date.now() + Number(response.expires_in) * 1000,
        }
        saveToken(token)
        notify()
        resolve()
      }
      client.error_callback = error => reject(new Error(error.type))
      client.requestAccessToken({ prompt })
    })

  return {
    /** Resolves when Google's script has loaded. */
    loaded,

    /** Whether there's a usable token. */
    isSignedIn: isValid,

    /** Whether Herb has granted access in this browser before. */
    hasGranted: () => readFlag(),

    /** Sign in from a click: a consent screen the first time, a self-closing popup after that. */
    async signIn() {
      await request(readFlag() ? "" : "consent")
      writeFlag()
    },

    /** Renew the token from a click or key press if it's about to expire. */
    renewIfDue() {
      if (!readFlag() || (token && token.expiresAt > Date.now() + RENEW_BEFORE_MS)) return
      request("").catch(() => {})
    },

    /** Get the current token for an API request. */
    async getToken() {
      if (isValid()) return token!.value
      throw new SignInRequired()
    },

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

/** Load Google Identity Services once. */
const loadScript = () =>
  new Promise<void>((resolve, reject) => {
    if (window.google?.accounts) return resolve()
    const script = document.createElement("script")
    script.src = "https://accounts.google.com/gsi/client"
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("Couldn't load Google sign-in"))
    document.head.append(script)
  })

// The token lives in session storage, so a reload keeps it but it never outlives the browser.
const readToken = (): Token | null => {
  try {
    const stored = JSON.parse(sessionStorage.getItem(TOKEN_KEY) ?? "null") as Token | null
    return stored && stored.expiresAt > Date.now() ? stored : null
  } catch {
    return null
  }
}

const saveToken = (token: Token) => {
  try {
    sessionStorage.setItem(TOKEN_KEY, JSON.stringify(token))
  } catch {
    // Without storage, Herb signs in again after a reload.
  }
}

const readFlag = () => {
  try {
    return localStorage.getItem(GRANTED_KEY) === "1"
  } catch {
    return false
  }
}

const writeFlag = () => {
  try {
    localStorage.setItem(GRANTED_KEY, "1")
  } catch {
    // Without storage, the next sign-in shows the consent screen again.
  }
}

const SCOPE = "https://www.googleapis.com/auth/calendar"
const TOKEN_KEY = "calendar:google-token"
const GRANTED_KEY = "calendar:google-granted"
/** Renew on interaction in the token's last ten minutes. */
const RENEW_BEFORE_MS = 10 * 60_000

/** An access token and when it expires. */
type Token = {
  /** The token. */
  value: string
  /** Expiry, in epoch milliseconds. */
  expiresAt: number
}

/** The part of Google Identity Services' token client this app uses. */
type TokenClient = {
  /** Called with the token response. */
  callback: (response: { access_token?: string; expires_in?: string; error?: string }) => void
  /** Called when the popup fails or is closed. */
  error_callback?: (error: { type: string }) => void
  /** Open the popup. */
  requestAccessToken(options: { prompt: string }): void
}

declare global {
  interface Window {
    /** Google Identity Services, once loaded. */
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(config: {
            client_id: string
            scope: string
            callback: TokenClient["callback"]
          }): TokenClient
        }
      }
    }
  }
}

/** A Google sign-in session. */
export type GoogleAuth = ReturnType<typeof createGoogleAuth>
