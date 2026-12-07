import { describe, it, expect, beforeAll, beforeEach } from "vitest"
import { testDb, actorOf } from "./helpers"
import type { Db } from "../lib/db"
import { ensureAccount, createProfile, listProfiles } from "../lib/services/profiles"
import { ageOn, enableAdultMode, verifyAdultPin, adultStatus, disableAdultMode } from "../lib/services/adult"
import { signAdultCookie, verifyAdultCookie } from "../lib/session"
import { validAdultSites } from "../lib/adult-sites"

let db: Db
beforeAll(() => { process.env.PROFILE_COOKIE_SECRET = "t" })
beforeEach(async () => { db = await testDb() })

async function fam() {
  const acc = await ensureAccount(db, "u")
  const owner = await createProfile(db, acc.id, null, { name: "A", kind: "adult" })
  const o = actorOf(owner)
  const kid = actorOf(await createProfile(db, acc.id, o, { name: "K", kind: "child" }))
  const teen = actorOf(await createProfile(db, acc.id, o, { name: "T", kind: "teen" }))
  return { acc, o, kid, teen }
}
const now = new Date("2026-12-07T00:00:00Z")

describe("age", () => {
  it("computes age and rejects bad dates", () => {
    expect(ageOn("2008-12-07", now)).toBe(18)
    expect(ageOn("2008-12-08", now)).toBe(17)
    expect(ageOn("2026-02-30", now)).toBeNull()
    expect(ageOn("nope", now)).toBeNull()
    expect(ageOn("2030-01-01", now)).toBeNull()
  })
})

describe("adult mode", () => {
  it("child and teen can never enable", async () => {
    const f = await fam()
    await expect(enableAdultMode(db, f.kid, { birthDate: "1990-01-01", pin: "1234" }, now)).rejects.toThrow(/adult profiles/)
    await expect(enableAdultMode(db, f.teen, { birthDate: "1990-01-01", pin: "1234" }, now)).rejects.toThrow(/adult profiles/)
    expect((await adultStatus(db, f.kid)).enabled).toBe(false)
  })
  it("requires 18+ and a valid PIN", async () => {
    const f = await fam()
    await expect(enableAdultMode(db, f.o, { birthDate: "2015-01-01", pin: "1234" }, now)).rejects.toThrow(/18/)
    await expect(enableAdultMode(db, f.o, { birthDate: "1990-01-01", pin: "12" }, now)).rejects.toThrow(/PIN/)
    await enableAdultMode(db, f.o, { birthDate: "1990-01-01", pin: "4321" }, now)
    expect((await adultStatus(db, f.o)).enabled).toBe(true)
  })
  it("PIN check with lockout; secrets never exposed", async () => {
    const f = await fam()
    await enableAdultMode(db, f.o, { birthDate: "1990-01-01", pin: "4321" }, now)
    await expect(verifyAdultPin(db, f.o, "4321", now)).resolves.toBeUndefined()
    for (let i = 0; i < 4; i++) await expect(verifyAdultPin(db, f.o, "0000", now)).rejects.toThrow(/Wrong/)
    await expect(verifyAdultPin(db, f.o, "0000", now)).rejects.toThrow(/Too many/)
    await expect(verifyAdultPin(db, f.o, "4321", now)).rejects.toThrow(/Too many/)
    expect(JSON.stringify(await listProfiles(db, f.acc.id))).not.toMatch(/1990|adult_?pin/i)
  })
  it("disable removes PIN and DOB", async () => {
    const f = await fam()
    await enableAdultMode(db, f.o, { birthDate: "1990-01-01", pin: "4321" }, now)
    await disableAdultMode(db, f.o)
    await expect(verifyAdultPin(db, f.o, "4321", now)).rejects.toThrow(/not enabled/)
  })
})

describe("unlock cookie", () => {
  it("binds profile/account/expiry", () => {
    const c = signAdultCookie("p", "a")
    expect(verifyAdultCookie(c, "p", "a")).toBe(true)
    expect(verifyAdultCookie(c, "p2", "a")).toBe(false)
    expect(verifyAdultCookie(c, "p", "a2")).toBe(false)
    expect(verifyAdultCookie(c, "p", "a", Date.now() + 31 * 60_000)).toBe(false)
    expect(verifyAdultCookie(c.slice(0, -2) + "xx", "p", "a")).toBe(false)
  })
})

describe("site list", () => {
  it("ships empty", () => { expect(validAdultSites()).toEqual([]) })
})
