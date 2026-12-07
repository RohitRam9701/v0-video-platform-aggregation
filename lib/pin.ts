import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto"

export const PIN_RE = /^\d{4,8}$/
export const MAX_PIN_ATTEMPTS = 5
export const LOCK_MINUTES = 5

export function hashPin(pin: string): string {
  const salt = randomBytes(16)
  const hash = scryptSync(pin, salt, 32)
  return `${salt.toString("hex")}:${hash.toString("hex")}`
}

export function checkPin(pin: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":")
  if (!saltHex || !hashHex) return false
  const expected = Buffer.from(hashHex, "hex")
  const actual = scryptSync(pin, Buffer.from(saltHex, "hex"), expected.length)
  return timingSafeEqual(actual, expected)
}
