import { describe, it, expect, beforeAll } from "vitest"
import { signProfileCookie, verifyProfileCookie } from "../lib/session"

beforeAll(() => { process.env.PROFILE_COOKIE_SECRET = "test-secret" })

describe("profile cookie", () => {
  it("round-trips for same account", () => {
    expect(verifyProfileCookie(signProfileCookie("p1", "a1"), "a1")).toBe("p1")
  })
  it("rejects other account, tampering, expiry", () => {
    const c = signProfileCookie("p1", "a1")
    expect(verifyProfileCookie(c, "a2")).toBeNull()
    expect(verifyProfileCookie(c.replace("p1", "p2"), "a1")).toBeNull()
    expect(verifyProfileCookie(c, "a1", Date.now() + 13 * 3600 * 1000)).toBeNull()
    expect(verifyProfileCookie(undefined, "a1")).toBeNull()
    expect(verifyProfileCookie("garbage", "a1")).toBeNull()
  })
})
