import { describe, expect, it } from "vitest"
import { openSealed } from "../openSealed.js"
import { seal } from "../seal.js"

describe("sealed cookies", () => {
  it("round-trips a value with the same secret", () => {
    expect(openSealed(seal({ refreshToken: "r1" }, "secret"), "secret")).toEqual({
      refreshToken: "r1",
    })
  })

  it("refuses a value sealed with another secret or changed in transit", () => {
    const sealed = seal({ refreshToken: "r1" }, "secret")
    expect(openSealed(sealed, "other")).toBeUndefined()
    expect(openSealed(`${sealed.slice(0, -2)}AA`, "secret")).toBeUndefined()
  })
})
