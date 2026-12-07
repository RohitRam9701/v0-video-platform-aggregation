import { and, eq, count } from "drizzle-orm"
import type { Db } from "../db"
import { accounts, profiles, profileWorkspaces } from "../db/schema"
import { PIN_RE, LOCK_MINUTES, MAX_PIN_ATTEMPTS, hashPin, checkPin } from "../pin"
import { PermissionError, assertManageProfiles, assertWorkspace, type ActorProfile } from "../permissions"
import { allowedWorkspaces, type ProfileKind } from "../workspaces"

export type Profile = typeof profiles.$inferSelect
export type PublicProfile = Omit<Profile, "pinHash" | "failedPinAttempts" | "lockedUntil" | "adultPinHash" | "adultFailedAttempts" | "adultLockedUntil" | "adultBirthDate"> & { hasPin: boolean }

export const toPublic = (p: Profile): PublicProfile => {
  const { pinHash, failedPinAttempts: _f, lockedUntil: _l, adultPinHash: _a, adultFailedAttempts: _b, adultLockedUntil: _c, adultBirthDate: _d, ...rest } = p
  return { ...rest, hasPin: !!pinHash }
}

export async function ensureAccount(db: Db, clerkUserId: string, email?: string | null) {
  const [row] = await db.insert(accounts).values({ clerkUserId, email: email ?? null }).onConflictDoNothing().returning()
  if (row) return row
  const [existing] = await db.select().from(accounts).where(eq(accounts.clerkUserId, clerkUserId))
  return existing
}

export async function listProfiles(db: Db, accountId: string) {
  return (await db.select().from(profiles).where(eq(profiles.accountId, accountId)).orderBy(profiles.createdAt)).map(toPublic)
}

/** Fetch a profile only if it belongs to the account (account isolation). */
export async function getOwnedProfile(db: Db, accountId: string, profileId: string): Promise<Profile | null> {
  const [p] = await db.select().from(profiles).where(and(eq(profiles.id, profileId), eq(profiles.accountId, accountId)))
  return p ?? null
}

export interface CreateProfileInput { name: string; kind: ProfileKind; avatar?: string; pin?: string }

function cleanName(name: string) {
  const n = name.trim()
  if (!n || n.length > 40) throw new PermissionError("Name must be 1-40 characters", 400)
  return n
}

/** `actor` is the unlocked active profile; null is only allowed when the account has no profiles yet. */
export async function createProfile(db: Db, accountId: string, actor: ActorProfile | null, input: CreateProfileInput) {
  const [{ n }] = await db.select({ n: count() }).from(profiles).where(eq(profiles.accountId, accountId))
  const first = n === 0
  if (!first) {
    if (!actor || actor.accountId !== accountId) throw new PermissionError("Select a profile first", 401)
    assertManageProfiles(actor)
  }
  if (n >= 8) throw new PermissionError("Profile limit reached (8)", 400)
  if (input.pin !== undefined && !PIN_RE.test(input.pin)) throw new PermissionError("PIN must be 4-8 digits", 400)
  const kind: ProfileKind = first ? "adult" : input.kind
  const [p] = await db.insert(profiles).values({
    accountId, name: cleanName(input.name), kind, avatar: input.avatar?.slice(0, 8) || "🙂",
    role: first ? "owner" : "member", pinHash: input.pin ? hashPin(input.pin) : null,
    activeWorkspace: allowedWorkspaces(kind)[0]?.id ?? "general",
  }).returning()
  return toPublic(p)
}

export async function updateProfile(db: Db, actor: ActorProfile, profileId: string, patch: { name?: string; avatar?: string; kind?: ProfileKind; pin?: string | null }) {
  const target = await getOwnedProfile(db, actor.accountId, profileId)
  if (!target) throw new PermissionError("Profile not found", 404)
  // A profile may change its own name/avatar/PIN; only owners change kind or touch others.
  if (target.id !== actor.id) assertManageProfiles(actor)
  const set: Partial<typeof profiles.$inferInsert> = {}
  if (patch.name !== undefined) set.name = cleanName(patch.name)
  if (patch.avatar !== undefined) set.avatar = patch.avatar.slice(0, 8)
  if (patch.kind !== undefined) {
    assertManageProfiles(actor)
    if (target.role === "owner" && patch.kind !== "adult") throw new PermissionError("Owner must stay an adult profile", 400)
    set.kind = patch.kind
  }
  if (patch.pin !== undefined) {
    if (patch.pin === null) {
      if (target.kind !== "adult" && target.id === actor.id) throw new PermissionError("Only an owner can remove this PIN")
      set.pinHash = null
    } else {
      if (!PIN_RE.test(patch.pin)) throw new PermissionError("PIN must be 4-8 digits", 400)
      set.pinHash = hashPin(patch.pin)
    }
    set.failedPinAttempts = 0
    set.lockedUntil = null
  }
  if (!Object.keys(set).length) return toPublic(target)
  const [p] = await db.update(profiles).set(set).where(eq(profiles.id, profileId)).returning()
  if (set.kind) {
    const ok = allowedWorkspaces(p.kind).map((w) => w.id)
    if (!ok.includes(p.activeWorkspace)) await db.update(profiles).set({ activeWorkspace: ok[0] }).where(eq(profiles.id, p.id))
  }
  return toPublic(p)
}

export async function deleteProfile(db: Db, actor: ActorProfile, profileId: string) {
  assertManageProfiles(actor)
  const target = await getOwnedProfile(db, actor.accountId, profileId)
  if (!target) throw new PermissionError("Profile not found", 404)
  if (target.role === "owner") throw new PermissionError("The owner profile cannot be deleted", 400)
  await db.delete(profiles).where(eq(profiles.id, profileId))
}

export type PinResult = { ok: true; profile: Profile } | { ok: false; reason: "not_found" | "locked" | "wrong"; retryAfterSec?: number; attemptsLeft?: number }

export async function verifyPin(db: Db, accountId: string, profileId: string, pin: string | undefined, now = new Date()): Promise<PinResult> {
  const p = await getOwnedProfile(db, accountId, profileId)
  if (!p) return { ok: false, reason: "not_found" }
  if (!p.pinHash) return { ok: true, profile: p }
  if (p.lockedUntil && p.lockedUntil > now) return { ok: false, reason: "locked", retryAfterSec: Math.ceil((p.lockedUntil.getTime() - now.getTime()) / 1000) }
  if (pin && checkPin(pin, p.pinHash)) {
    await db.update(profiles).set({ failedPinAttempts: 0, lockedUntil: null }).where(eq(profiles.id, p.id))
    return { ok: true, profile: p }
  }
  const attempts = (p.lockedUntil && p.lockedUntil <= now ? 0 : p.failedPinAttempts) + 1
  if (attempts >= MAX_PIN_ATTEMPTS) {
    await db.update(profiles).set({ failedPinAttempts: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) }).where(eq(profiles.id, p.id))
    return { ok: false, reason: "locked", retryAfterSec: LOCK_MINUTES * 60 }
  }
  await db.update(profiles).set({ failedPinAttempts: attempts }).where(eq(profiles.id, p.id))
  return { ok: false, reason: "wrong", attemptsLeft: MAX_PIN_ATTEMPTS - attempts }
}

export async function setActiveWorkspace(db: Db, actor: ActorProfile, workspaceId: string) {
  assertWorkspace(actor, workspaceId)
  await db.update(profiles).set({ activeWorkspace: workspaceId }).where(and(eq(profiles.id, actor.id), eq(profiles.accountId, actor.accountId)))
  await db.insert(profileWorkspaces).values({ profileId: actor.id, workspaceId, enabled: true }).onConflictDoNothing()
}
