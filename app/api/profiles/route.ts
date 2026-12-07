import { NextResponse } from "next/server"
import { api, readJson, requireAccount, currentActor } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { createProfile, listProfiles } from "@/lib/services/profiles"
import { PROFILE_COOKIE, PROFILE_TTL_SEC, signProfileCookie } from "@/lib/session"
import { PermissionError } from "@/lib/permissions"

export const GET = api(async () => ({ profiles: await listProfiles(getDb(), (await requireAccount()).id) }))

export const POST = api(async (req) => {
  const account = await requireAccount()
  const body = await readJson<{ name?: string; kind?: "adult" | "teen" | "child"; avatar?: string; pin?: string }>(req)
  if (typeof body.name !== "string" || !["adult", "teen", "child"].includes(body.kind ?? "")) throw new PermissionError("name and kind required", 400)
  const db = getDb()
  const actor = await currentActor(account.id)
  const hadProfiles = (await listProfiles(db, account.id)).length > 0
  const profile = await createProfile(db, account.id, actor, { name: body.name, kind: body.kind!, avatar: body.avatar, pin: body.pin })
  const res = NextResponse.json({ profile }, { headers: { "Cache-Control": "no-store" } })
  if (!hadProfiles) // first profile: sign the new owner straight in
    res.cookies.set(PROFILE_COOKIE, signProfileCookie(profile.id, account.id), { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: PROFILE_TTL_SEC })
  return res
})
