import { afterEach, describe, expect, it, vi } from "vitest"
import { createGoogleAuth } from "../createGoogleAuth"

describe("createGoogleAuth", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("shares one token request between the sign-in check and the first API call", async () => {
    const fetch = vi.fn(async () =>
      Response.json({ token: "token", expiresAt: Date.now() + 3_600_000 }),
    )
    vi.stubGlobal("fetch", fetch)
    const auth = createGoogleAuth()
    await Promise.all([auth.check(), auth.getToken()])
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(auth.status()).toBe("signedIn")
  })
})
