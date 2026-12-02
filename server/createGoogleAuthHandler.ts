import { createHash, randomBytes } from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"
import { openSealed } from "./openSealed.js"
import { readBody } from "./readBody.js"
import { seal } from "./seal.js"
import { searchPeople } from "./searchPeople.js"
import { sendJson } from "./sendJson.js"

/**
 * Sign in to Google with the authorization-code flow, so the page gets fresh access tokens
 * without popups. The refresh token lives in an encrypted, HTTP-only cookie, which works the same
 * under pnpm dev and in Vercel functions with no disk or shared memory. Routes:
 * /api/google/login, /api/google/callback, /api/google/token, /api/google/contacts and /api/google/logout.
 */
export function createGoogleAuthHandler(
  /** OAuth client and the secret that seals cookies. */
  { clientId, clientSecret, sessionSecret }: Options,
) {
  // Access tokens, by a hash of the refresh token they came from, while this instance lives.
  const accessTokens = new Map<string, AccessToken>()

  /** Exchange a code or refresh token at Google's token endpoint. */
  const requestToken = async (params: Record<string, string>) => {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
    })
    return { ok: response.ok, body: (await response.json()) as TokenResponse }
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    const secure = req.headers["x-forwarded-proto"] === "https"
    const origin = `${secure ? "https" : "http"}://${req.headers.host}`
    const url = new URL(req.url ?? "/", origin)
    const redirectUri = `${origin}/api/google/callback`
    const cookies = parseCookies(req.headers.cookie)
    const cookie = (name: string, value: string, maxAge: number) =>
      `${name}=${value}; Path=/api/google; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`

    if (url.pathname === "/api/google/login") {
      const state = randomBytes(16).toString("hex")
      const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth")
      auth.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: SCOPES.join(" "),
        // Offline access with forced consent is what makes Google return a refresh token.
        access_type: "offline",
        prompt: "consent",
        state,
      }).toString()
      res.setHeader("Set-Cookie", [cookie(STATE_COOKIE, state, 600)])
      res.writeHead(302, { Location: auth.toString() }).end()
      return
    }

    if (url.pathname === "/api/google/callback") {
      const state = url.searchParams.get("state")
      const code = url.searchParams.get("code")
      if (!state || state !== cookies[STATE_COOKIE] || !code)
        return sendJson(res, 400, { error: "Sign-in expired; try again" })
      const { ok, body } = await requestToken({
        code,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      })
      if (!ok || !body.refresh_token)
        return sendJson(res, 502, { error: body.error_description ?? "No refresh token" })
      remember(body.refresh_token, body)
      res.setHeader("Set-Cookie", [
        cookie(TOKEN_COOKIE, seal({ refreshToken: body.refresh_token }, sessionSecret), MAX_AGE),
        cookie(STATE_COOKIE, "", 0),
      ])
      res.writeHead(302, { Location: "/" }).end()
      return
    }

    const contacts = url.pathname === "/api/google/contacts" && req.method === "POST"
    if (url.pathname === "/api/google/token" || contacts) {
      res.setHeader("Cache-Control", "private, no-store")
      const sealed = cookies[TOKEN_COOKIE]
      const refreshToken =
        sealed && openSealed<{ refreshToken: string }>(sealed, sessionSecret)?.refreshToken
      if (!refreshToken) return sendJson(res, 401, { error: "Not signed in" })

      let access = accessTokens.get(hash(refreshToken))
      if (!access || access.expiresAt <= Date.now() + 60_000) {
        const { ok, body } = await requestToken({
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        })
        if (!ok) {
          // A revoked or expired grant means signing in again.
          if (body.error === "invalid_grant")
            res.setHeader("Set-Cookie", [cookie(TOKEN_COOKIE, "", 0)])
          return sendJson(res, 401, {
            error: body.error_description ?? body.error ?? "Couldn't refresh",
          })
        }
        access = remember(refreshToken, body)
      }

      if (!contacts) return sendJson(res, 200, access)
      const query = await readBody(req).then(parseContactQuery)
      if (query === undefined) return sendJson(res, 400, { error: "Invalid contact search" })
      return sendJson(res, 200, await searchPeople(access.token, query))
    }

    if (url.pathname === "/api/google/logout" && req.method === "POST") {
      res.setHeader("Set-Cookie", [cookie(TOKEN_COOKIE, "", 0)])
      return sendJson(res, 200, {})
    }

    return sendJson(res, 404, { error: "Not found" })
  }

  /** Cache a fresh access token and return it in the page's shape. */
  function remember(refreshToken: string, body: TokenResponse) {
    const token = { token: body.access_token!, expiresAt: Date.now() + body.expires_in! * 1000 }
    accessTokens.set(hash(refreshToken), token)
    return token
  }
}

/** Read a Cookie header into name–value pairs. */
const parseCookies = (header = ""): Record<string, string> =>
  Object.fromEntries(
    header
      .split(";")
      .map(part => part.trim().split("="))
      .filter(([name]) => name)
      .map(([name, ...rest]) => [name, rest.join("=")]),
  )

const hash = (value: string) => createHash("sha256").update(value).digest("hex")

/** Read the guest search term without putting names or email addresses into request URLs. */
function parseContactQuery(
  /** The JSON request body. */
  body: string,
) {
  try {
    const query: unknown = JSON.parse(body)?.query
    return typeof query === "string" && query.length <= 320 ? query.trim() : undefined
  } catch {
    return undefined
  }
}

const SCOPES = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/contacts.readonly",
  "https://www.googleapis.com/auth/contacts.other.readonly",
]

const TOKEN_COOKIE = "calendar_google"
const STATE_COOKIE = "calendar_oauth_state"
/** Chrome caps cookie lifetimes at 400 days. */
const MAX_AGE = 400 * 24 * 60 * 60

/** An access token for the page. */
type AccessToken = {
  /** The token. */
  token: string
  /** Expiry, in epoch milliseconds. */
  expiresAt: number
}

/** Google's token endpoint response. */
type TokenResponse = {
  access_token?: string
  expires_in?: number
  refresh_token?: string
  error?: string
  error_description?: string
}

type Options = {
  /** OAuth client ID. */
  clientId: string
  /** OAuth client secret. */
  clientSecret: string
  /** Secret that encrypts the refresh-token cookie. */
  sessionSecret: string
}
