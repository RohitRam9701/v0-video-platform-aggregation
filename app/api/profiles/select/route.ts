import { NextResponse } from "next/server"
import { api, readJson, requireAccount } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { toPublic, verifyPin } from "@/lib/services/profiles"
import { PROFILE_COOKIE, PROFILE_TTL_SEC, signProfileCookie } from "@/lib/session"

export const POST = api(async (req) => {
  const account = await requireAccount()
  const { profileId, pin } = await readJson<{ profileId?: string; pin?: string }>(req)
  if (!profileId) return NextResponse.json({ error: "profileId required" }, { status: 400 })
  const r = await verifyPin(getDb(), account.id, profileId, typeof pin === "string" ? pin : undefined)
  if (!r.ok) {
    const status = r.reason === "not_found" ? 404 : r.reason === "locked" ? 429 : 401
    return NextResponse.json({ error: r.reason === "locked" ? "Too many attempts. Try again later." : r.reason === "wrong" ? "Wrong PIN" : "Profile not found", reason: r.reason, retryAfterSec: r.retryAfterSec, attemptsLeft: r.attemptsLeft }, { status })
  }
  const res = NextResponse.json({ profile: toPublic(r.profile) }, { headers: { "Cache-Control": "no-store" } })
  res.cookies.set(PROFILE_COOKIE, signProfileCookie(r.profile.id, account.id), { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: PROFILE_TTL_SEC })
  return res
})
