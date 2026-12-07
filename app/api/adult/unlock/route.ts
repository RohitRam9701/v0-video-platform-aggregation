import { NextResponse } from "next/server"
import { api, readJson, requireActor } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { PermissionError } from "@/lib/permissions"
import { ADULT_COOKIE, ADULT_TTL_SEC, signAdultCookie } from "@/lib/session"
import { verifyAdultPin } from "@/lib/services/adult"

export const POST = api(async (req) => {
  const { account, actor } = await requireActor()
  const { pin } = await readJson<{ pin?: string }>(req)
  if (typeof pin !== "string") throw new PermissionError("pin required", 400)
  await verifyAdultPin(getDb(), actor, pin)
  const res = NextResponse.json({ ok: true })
  res.cookies.set(ADULT_COOKIE, signAdultCookie(actor.id, account.id), { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: ADULT_TTL_SEC })
  return res
})
