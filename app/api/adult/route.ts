import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { api, readJson, requireActor } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { PermissionError } from "@/lib/permissions"
import { ADULT_COOKIE, verifyAdultCookie } from "@/lib/session"
import { adultStatus, disableAdultMode, enableAdultMode } from "@/lib/services/adult"
import { validAdultSites } from "@/lib/adult-sites"

/** Sites are returned only when enabled AND unlocked for this profile. */
export const GET = api(async () => {
  const { account, actor } = await requireActor()
  const st = await adultStatus(getDb(), actor)
  const unlocked = st.enabled && verifyAdultCookie((await cookies()).get(ADULT_COOKIE)?.value, actor.id, account.id)
  return { ...st, unlocked, sites: unlocked ? validAdultSites() : [] }
})

export const POST = api(async (req) => {
  const { actor } = await requireActor()
  const { birthDate, pin } = await readJson<{ birthDate?: string; pin?: string }>(req)
  if (typeof birthDate !== "string" || typeof pin !== "string") throw new PermissionError("birthDate and pin required", 400)
  await enableAdultMode(getDb(), actor, { birthDate, pin })
  return { ok: true }
})

export const DELETE = api(async () => {
  const { actor } = await requireActor()
  await disableAdultMode(getDb(), actor)
  const res = NextResponse.json({ ok: true })
  res.cookies.set(ADULT_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 0 })
  return res
})
