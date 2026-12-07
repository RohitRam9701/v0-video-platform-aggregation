import { NextResponse } from "next/server"
import { api } from "@/lib/auth"
import { PROFILE_COOKIE } from "@/lib/session"

export const POST = api(async () => {
  const res = NextResponse.json({ ok: true })
  res.cookies.set(PROFILE_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 0 })
  return res
})
