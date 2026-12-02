import { randomBytes } from "node:crypto"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import type { IncomingMessage, ServerResponse } from "node:http"
import { dirname } from "node:path"
import { sendJson } from "./sendJson.ts"

/**
 * Sign in to Google with the authorization-code flow, keeping the refresh token in a local file
 * so the page can get fresh access tokens without popups. Routes: /api/google/login,
 * /api/google/callback, /api/google/token and /api/google/logout.
 */
export function createGoogleAuthHandler(
  /** OAuth client and where to keep the refresh token. */
  { clientId, clientSecret, tokenFile }: Options,
) {
  const states = new Set<string>()
  let access: { token: string; expiresAt: number } | null = null

  const readRefreshToken = async () => {
    try {
      return (JSON.parse(await readFile(tokenFile, "utf8")) as { refreshToken?: string })
        .refreshToken
    } catch {
      return undefined
    }
  }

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
    const url = new URL(req.url ?? "/", `http://${req.headers.host}`)
    const redirectUri = `${url.origin}/api/google/callback`

    if (url.pathname === "/api/google/login") {
      const state = randomBytes(16).toString("hex")
      states.add(state)
      const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth")
      auth.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "https://www.googleapis.com/auth/calendar",
        // Offline access with forced consent is what makes Google return a refresh token.
        access_type: "offline",
        prompt: "consent",
        state,
      }).toString()
      res.writeHead(302, { Location: auth.toString() }).end()
      return
    }

    if (url.pathname === "/api/google/callback") {
      const state = url.searchParams.get("state") ?? ""
      const code = url.searchParams.get("code")
      if (!states.delete(state) || !code)
        return sendJson(res, 400, { error: "Sign-in expired; try again" })
      const { ok, body } = await requestToken({
        code,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      })
      if (!ok || !body.refresh_token)
        return sendJson(res, 502, { error: body.error_description ?? "No refresh token" })
      await mkdir(dirname(tokenFile), { recursive: true })
      await writeFile(tokenFile, JSON.stringify({ refreshToken: body.refresh_token }), {
        mode: 0o600,
      })
      access = { token: body.access_token!, expiresAt: Date.now() + body.expires_in! * 1000 }
      res.writeHead(302, { Location: "/" }).end()
      return
    }

    if (url.pathname === "/api/google/token") {
      if (access && access.expiresAt > Date.now() + 60_000) return sendJson(res, 200, access)
      const refreshToken = await readRefreshToken()
      if (!refreshToken) return sendJson(res, 401, { error: "Not signed in" })
      const { ok, body } = await requestToken({
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      })
      if (!ok) {
        // A revoked or expired grant means signing in again.
        if (body.error === "invalid_grant") await rm(tokenFile, { force: true })
        return sendJson(res, 401, {
          error: body.error_description ?? body.error ?? "Couldn't refresh",
        })
      }
      access = { token: body.access_token!, expiresAt: Date.now() + body.expires_in! * 1000 }
      return sendJson(res, 200, access)
    }

    if (url.pathname === "/api/google/logout" && req.method === "POST") {
      access = null
      await rm(tokenFile, { force: true })
      return sendJson(res, 200, {})
    }

    return sendJson(res, 404, { error: "Not found" })
  }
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
  /** File that keeps the refresh token. */
  tokenFile: string
}
