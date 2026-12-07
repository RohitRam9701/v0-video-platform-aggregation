import { createHmac, timingSafeEqual } from "node:crypto"

export const PROFILE_COOKIE = "omnivid_profile"
export const PROFILE_TTL_SEC = 12 * 60 * 60

function secret() {
  const s = process.env.PROFILE_COOKIE_SECRET || process.env.CLERK_SECRET_KEY
  if (!s) throw new Error("No signing secret configured")
  return s
}
const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url")

/** Cookie value binds profile + account + expiry. Only issued after PIN success. */
export function signProfileCookie(profileId: string, accountId: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + PROFILE_TTL_SEC
  const data = `${profileId}.${accountId}.${exp}`
  return `${data}.${sign(data)}`
}

export function verifyProfileCookie(value: string | undefined, accountId: string, now = Date.now()): string | null {
  if (!value) return null
  const parts = value.split(".")
  if (parts.length !== 4) return null
  const [pid, aid, exp, sig] = parts
  const expected = sign(`${pid}.${aid}.${exp}`)
  const a = Buffer.from(sig), b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  if (aid !== accountId || Number(exp) < Math.floor(now / 1000)) return null
  return pid
}
