import { Readable } from "node:stream"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createGoogleAuthHandler } from "../createGoogleAuthHandler.js"
import { seal } from "../seal.js"

describe("createGoogleAuthHandler", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("says Herb isn't signed in when there's no cookie", async () => {
    const { status } = await call("/api/google/token")
    expect(status).toBe(401)
  })

  it("trades the refresh token in the cookie for an access token", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ access_token: "a1", expires_in: 3600 }),
    )
    vi.stubGlobal("fetch", fetch)
    const cookie = `calendar_google=${seal({ refreshToken: "r1" }, SECRET)}`
    const { status, body } = await call("/api/google/token", cookie)
    expect(status).toBe(200)
    expect(body.token).toBe("a1")
    expect(String(fetch.mock.calls[0][1].body)).toContain("refresh_token=r1")
  })

  it("keeps the refresh token in a secure cookie after Google signs Herb in", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ access_token: "a1", expires_in: 3600, refresh_token: "r1" }),
      ),
    )
    const login = await call("/api/google/login")
    const state = new URL(login.headers.location as string).searchParams.get("state")
    const stateCookie = (login.headers["set-cookie"] as string[])[0].split(";")[0]
    const callback = await call(`/api/google/callback?code=c1&state=${state}`, stateCookie)
    expect(callback.status).toBe(302)
    const saved = (callback.headers["set-cookie"] as string[]).find(c =>
      c.startsWith("calendar_google="),
    )!
    expect(saved).toMatch(/HttpOnly/)
    expect(saved).toMatch(/Secure/)
    expect(saved).not.toContain("r1")
  })

  it("refuses a callback whose state doesn't match the one it set", async () => {
    const { status } = await call(
      "/api/google/callback?code=c1&state=forged",
      "calendar_oauth_state=real",
    )
    expect(status).toBe(400)
  })

  it("requests read-only consent for both kinds of contacts", async () => {
    const login = await call("/api/google/login")
    const scopes = new URL(login.headers.location as string).searchParams.get("scope")?.split(" ")
    expect(scopes).toEqual([
      "https://www.googleapis.com/auth/calendar",
      "https://www.googleapis.com/auth/contacts.readonly",
      "https://www.googleapis.com/auth/contacts.other.readonly",
    ])
  })

  it("searches saved and other contacts with the Google session cookie", async () => {
    const fetch = vi.fn(async (input: string | URL, init: RequestInit) => {
      const url = new URL(input)
      if (url.hostname === "oauth2.googleapis.com")
        return Response.json({ access_token: "a1", expires_in: 3600 })
      expect(init.headers).toEqual({ Authorization: "Bearer a1" })
      expect(url.searchParams.get("query")).toBe("Alex")
      expect(url.searchParams.get("readMask")).toBe("names,emailAddresses")
      const name = url.pathname.endsWith("people:searchContacts") ? "Alex Saved" : "Alex Other"
      const email = name.replace(" ", ".").toLowerCase() + "@example.com"
      return Response.json({
        results: [
          { person: { names: [{ displayName: name }], emailAddresses: [{ value: email }] } },
        ],
      })
    })
    vi.stubGlobal("fetch", fetch)
    const cookie = `calendar_google=${seal({ refreshToken: "r1" }, SECRET)}`
    const { status, body, headers } = await call("/api/google/contacts", cookie, "Alex")
    expect(status).toBe(200)
    expect(headers["cache-control"]).toContain("no-store")
    expect(body.contacts).toEqual([
      { name: "Alex Saved", email: "alex.saved@example.com" },
      { name: "Alex Other", email: "alex.other@example.com" },
    ])
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it("requires a session before searching contacts", async () => {
    const { status } = await call("/api/google/contacts", undefined, "Alex")
    expect(status).toBe(401)
  })
})

/** Call the handler like an HTTPS request to the deployed site. */
const call = async (url: string, cookie?: string, query?: string) => {
  const handler = createGoogleAuthHandler({
    clientId: "id",
    clientSecret: "secret",
    sessionSecret: SECRET,
  })
  const req = Object.assign(Readable.from(query === undefined ? [] : [JSON.stringify({ query })]), {
    url,
    method: query === undefined ? "GET" : "POST",
    headers: {
      host: "calendar.example.com",
      "x-forwarded-proto": "https",
      ...(cookie && { cookie }),
    },
  })
  const headers: Record<string, unknown> = {}
  let status = 200
  let text = ""
  const res = {
    set statusCode(value: number) {
      status = value
    },
    setHeader: (name: string, value: unknown) => void (headers[name.toLowerCase()] = value),
    writeHead(code: number, extra: Record<string, string> = {}) {
      status = code
      for (const [name, value] of Object.entries(extra)) headers[name.toLowerCase()] = value
      return res
    },
    end: (chunk?: string) => void (text = chunk ?? ""),
  }
  await handler(req as never, res as never)
  return { status, headers, body: text ? JSON.parse(text) : undefined }
}

const SECRET = "test-session-secret"
