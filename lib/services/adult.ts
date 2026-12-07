import { eq } from "drizzle-orm"
import type { Db } from "../db"
import { profiles } from "../db/schema"
import { PIN_RE, LOCK_MINUTES, MAX_PIN_ATTEMPTS, hashPin, checkPin } from "../pin"
import { PermissionError, type ActorProfile } from "../permissions"

export const MIN_ADULT_AGE = 18

export function ageOn(dob: string, now = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null
  const d = new Date(`${dob}T00:00:00Z`)
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== dob) return null
  let age = now.getUTCFullYear() - d.getUTCFullYear()
  const m = now.getUTCMonth() - d.getUTCMonth()
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age--
  return age >= 0 && age < 130 ? age : null
}

async function load(db: Db, actor: ActorProfile) {
  const [p] = await db.select().from(profiles).where(eq(profiles.id, actor.id))
  if (!p || p.accountId !== actor.accountId) throw new PermissionError("Profile not found", 404)
  return p
}

/** Only an adult-type profile may use Adult Mode; child/teen are always refused. */
const assertAdultKind = (a: ActorProfile) => { if (a.kind !== "adult") throw new PermissionError("Adult Mode is only available to adult profiles") }

export async function adultStatus(db: Db, actor: ActorProfile) {
  const p = await load(db, actor)
  return { eligible: actor.kind === "adult", enabled: p.adultEnabled && actor.kind === "adult" }
}

export async function enableAdultMode(db: Db, actor: ActorProfile, input: { birthDate: string; pin: string }, now = new Date()) {
  assertAdultKind(actor)
  const age = ageOn(input.birthDate, now)
  if (age === null) throw new PermissionError("Enter a valid date of birth (YYYY-MM-DD)", 400)
  if (age < MIN_ADULT_AGE) throw new PermissionError(`You must be ${MIN_ADULT_AGE} or older to enable Adult Mode`)
  if (!PIN_RE.test(input.pin)) throw new PermissionError("PIN must be 4-8 digits", 400)
  await db.update(profiles).set({ adultEnabled: true, adultPinHash: hashPin(input.pin), adultBirthDate: input.birthDate, adultFailedAttempts: 0, adultLockedUntil: null }).where(eq(profiles.id, actor.id))
}

export async function verifyAdultPin(db: Db, actor: ActorProfile, pin: string, now = new Date()) {
  assertAdultKind(actor)
  const p = await load(db, actor)
  if (!p.adultEnabled || !p.adultPinHash) throw new PermissionError("Adult Mode is not enabled")
  if (p.adultLockedUntil && p.adultLockedUntil > now) throw new PermissionError("Too many attempts. Try again later.", 429)
  if (checkPin(pin, p.adultPinHash)) {
    await db.update(profiles).set({ adultFailedAttempts: 0, adultLockedUntil: null }).where(eq(profiles.id, p.id))
    return
  }
  const attempts = (p.adultLockedUntil && p.adultLockedUntil <= now ? 0 : p.adultFailedAttempts) + 1
  if (attempts >= MAX_PIN_ATTEMPTS) {
    await db.update(profiles).set({ adultFailedAttempts: 0, adultLockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) }).where(eq(profiles.id, p.id))
    throw new PermissionError("Too many attempts. Try again later.", 429)
  }
  await db.update(profiles).set({ adultFailedAttempts: attempts }).where(eq(profiles.id, p.id))
  throw new PermissionError("Wrong PIN", 401)
}

export async function disableAdultMode(db: Db, actor: ActorProfile) {
  await db.update(profiles).set({ adultEnabled: false, adultPinHash: null, adultBirthDate: null, adultFailedAttempts: 0, adultLockedUntil: null }).where(eq(profiles.id, actor.id))
}
