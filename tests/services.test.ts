import { describe, it, expect, beforeEach } from "vitest"
import { testDb, actorOf } from "./helpers"
import type { Db } from "../lib/db"
import { ensureAccount, createProfile, listProfiles, verifyPin, updateProfile, deleteProfile, setActiveWorkspace, getOwnedProfile } from "../lib/services/profiles"
import { createSection, listSections, updateSection, deleteSection, reorderSections } from "../lib/services/sections"
import { addVideoByUrl, listItems, removeItem } from "../lib/services/library"

let db: Db
const meta = async () => ({ title: "T", channel: "C", thumbnail: null })

async function family(clerk = "user_a") {
  const acc = await ensureAccount(db, clerk, `${clerk}@x.com`)
  const owner = await createProfile(db, acc.id, null, { name: "Dad", kind: "adult", pin: "1234" })
  const o = actorOf(owner)
  const kid = await createProfile(db, acc.id, o, { name: "Kid", kind: "child" })
  const teen = await createProfile(db, acc.id, o, { name: "Teen", kind: "teen" })
  return { acc, owner, o, kid, k: actorOf(kid), teen, t: actorOf(teen) }
}

beforeEach(async () => { db = await testDb() })

describe("profiles & permissions", () => {
  it("first profile is owner/adult; later ones need an adult owner", async () => {
    const f = await family()
    expect(f.owner.role).toBe("owner")
    await expect(createProfile(db, f.acc.id, f.k, { name: "x", kind: "adult" })).rejects.toThrow(/owner/i)
    await expect(createProfile(db, f.acc.id, null, { name: "x", kind: "adult" })).rejects.toThrow(/Select a profile/)
  })
  it("never exposes pin hash", async () => {
    const f = await family()
    const list = await listProfiles(db, f.acc.id)
    expect(JSON.stringify(list)).not.toMatch(/pinHash|pin_hash|[0-9a-f]{32}:[0-9a-f]{64}/)
    expect(list[0].hasPin).toBe(true)
  })
  it("isolates accounts", async () => {
    const a = await family("user_a"); const b = await family("user_b")
    expect(await getOwnedProfile(db, b.acc.id, a.owner.id)).toBeNull()
    expect((await verifyPin(db, b.acc.id, a.owner.id, "1234")).ok).toBe(false)
    await expect(deleteProfile(db, b.o, a.kid.id)).rejects.toThrow(/not found/i)
    await expect(updateProfile(db, b.o, a.kid.id, { name: "hax" })).rejects.toThrow(/not found/i)
  })
  it("PIN verify and lockout", async () => {
    const f = await family()
    expect((await verifyPin(db, f.acc.id, f.owner.id, "1234")).ok).toBe(true)
    const t0 = new Date()
    for (let i = 0; i < 4; i++) expect(await verifyPin(db, f.acc.id, f.owner.id, "0000", t0)).toMatchObject({ ok: false, reason: "wrong" })
    expect(await verifyPin(db, f.acc.id, f.owner.id, "0000", t0)).toMatchObject({ ok: false, reason: "locked" })
    expect(await verifyPin(db, f.acc.id, f.owner.id, "1234", t0)).toMatchObject({ ok: false, reason: "locked" })
    const later = new Date(t0.getTime() + 6 * 60_000)
    expect((await verifyPin(db, f.acc.id, f.owner.id, "1234", later)).ok).toBe(true)
  })
  it("rejects bad PIN format and kind escalation by non-owner", async () => {
    const f = await family()
    await expect(createProfile(db, f.acc.id, f.o, { name: "z", kind: "adult", pin: "12" })).rejects.toThrow(/PIN/)
    await expect(updateProfile(db, f.t, f.t.id, { kind: "adult" })).rejects.toThrow(/owner/i)
  })
  it("owner cannot be deleted; owner can delete kid", async () => {
    const f = await family()
    await expect(deleteProfile(db, f.o, f.owner.id)).rejects.toThrow(/owner/i)
    await deleteProfile(db, f.o, f.kid.id)
    expect((await listProfiles(db, f.acc.id)).length).toBe(2)
  })
})

describe("workspaces", () => {
  it("child profile is blocked from teen+ workspaces on the server", async () => {
    const f = await family()
    await expect(setActiveWorkspace(db, f.k, "gaming-sports")).rejects.toThrow(/access/i)
    await expect(listSections(db, f.k, "professional")).rejects.toThrow(/access/i)
    await setActiveWorkspace(db, f.k, "education")
    await setActiveWorkspace(db, f.t, "gaming-sports")
  })
  it("unknown workspace → 404", async () => {
    const f = await family()
    await expect(setActiveWorkspace(db, f.o, "nope")).rejects.toMatchObject({ status: 404 })
  })
})

describe("sections", () => {
  it("CRUD, hide, reorder", async () => {
    const f = await family()
    const a = await createSection(db, f.o, "education", "Physics")
    const b = await createSection(db, f.o, "education", "Maths")
    expect((await listSections(db, f.o, "education")).map((s) => s.name)).toEqual(["Physics", "Maths"])
    await reorderSections(db, f.o, "education", [b.id, a.id])
    expect((await listSections(db, f.o, "education")).map((s) => s.name)).toEqual(["Maths", "Physics"])
    expect((await updateSection(db, f.o, a.id, { hidden: true, name: "Phys" })).hidden).toBe(true)
    await deleteSection(db, f.o, a.id)
    expect((await listSections(db, f.o, "education")).length).toBe(1)
    await expect(reorderSections(db, f.o, "education", [b.id, b.id])).rejects.toThrow(/Invalid/)
  })
  it("sections are private per profile", async () => {
    const f = await family()
    const s = await createSection(db, f.o, "education", "Mine")
    await expect(updateSection(db, f.t, s.id, { name: "stolen" })).rejects.toThrow(/not found/i)
    await expect(deleteSection(db, f.k, s.id)).rejects.toThrow(/not found/i)
    expect(await listSections(db, f.t, "education")).toEqual([])
  })
  it("validates name", async () => {
    const f = await family()
    await expect(createSection(db, f.o, "education", "  ")).rejects.toThrow(/Section name/)
  })
})

describe("library / custom video URLs", () => {
  it("adds, dedupes within workspace, shares video row across profiles", async () => {
    const f = await family()
    const r1 = await addVideoByUrl(db, f.o, { workspaceId: "entertainment", url: "https://youtu.be/dQw4w9WgXcQ" }, meta)
    expect(r1.video.canonicalUrl).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
    await expect(addVideoByUrl(db, f.o, { workspaceId: "entertainment", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5" }, meta)).rejects.toMatchObject({ status: 409 })
    const r2 = await addVideoByUrl(db, f.t, { workspaceId: "entertainment", url: "https://youtu.be/dQw4w9WgXcQ" }, meta)
    expect(r2.video.id).toBe(r1.video.id)
    expect((await listItems(db, f.o, "entertainment")).length).toBe(1)
    expect((await listItems(db, f.k, "entertainment")).length).toBe(0)
  })
  it("child cannot add; section must be owned and in same workspace", async () => {
    const f = await family()
    await expect(addVideoByUrl(db, f.k, { workspaceId: "education", url: "https://youtu.be/dQw4w9WgXcQ" }, meta)).rejects.toThrow(/Child/)
    const s = await createSection(db, f.o, "education", "S")
    await expect(addVideoByUrl(db, f.t, { workspaceId: "education", url: "https://youtu.be/dQw4w9WgXcQ", sectionId: s.id }, meta)).rejects.toThrow(/Section not found/)
    await expect(addVideoByUrl(db, f.o, { workspaceId: "entertainment", url: "https://youtu.be/dQw4w9WgXcQ", sectionId: s.id }, meta)).rejects.toThrow(/Section not found/)
    const ok = await addVideoByUrl(db, f.o, { workspaceId: "education", url: "https://youtu.be/dQw4w9WgXcQ", sectionId: s.id }, meta)
    expect(ok.item.sectionId).toBe(s.id)
  })
  it("rejects invalid URLs and removes items only for owner", async () => {
    const f = await family()
    await expect(addVideoByUrl(db, f.o, { workspaceId: "general", url: "javascript:alert(1)" }, meta)).rejects.toThrow(/valid video URL/)
    const r = await addVideoByUrl(db, f.o, { workspaceId: "general", url: "https://vimeo.com/76979871" }, meta)
    await expect(removeItem(db, f.t, r.item.id)).rejects.toThrow(/not found/i)
    await removeItem(db, f.o, r.item.id)
    expect((await listItems(db, f.o, "general")).length).toBe(0)
  })
})
