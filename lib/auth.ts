import { cookies, headers } from "next/headers"
import { NextResponse } from "next/server"
import { auth } from "@clerk/nextjs/server"
import { dbConfigured, getDb } from "./db"
import { PermissionError, type ActorProfile } from "./permissions"
import { PROFILE_COOKIE, verifyProfileCookie } from "./session"
import { ensureAccount, getOwnedProfile } from "./services/profiles"

export const clerkConfigured = () => Boolean(process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)
/** Accounts/profiles/workspaces need both Clerk and the database. Otherwise the app runs in guest mode. */
export const accountsEnabled = () => clerkConfigured() && dbConfigured()

export async function requireAccount() {
  if (!accountsEnabled()) throw new PermissionError("Accounts are not configured on this deployment", 503)
  const { userId } = await auth()
  if (!userId) throw new PermissionError("Sign in required", 401)
  return ensureAccount(getDb(), userId)
}

export async function currentActor(accountId: string): Promise<ActorProfile | null> {
  const jar = await cookies()
  const pid = verifyProfileCookie(jar.get(PROFILE_COOKIE)?.value, accountId)
  if (!pid) return null
  const p = await getOwnedProfile(getDb(), accountId, pid)
  return p ? { id: p.id, accountId: p.accountId, kind: p.kind, role: p.role } : null
}

export async function requireActor() {
  const account = await requireAccount()
  const actor = await currentActor(account.id)
  if (!actor) throw new PermissionError("Select a profile first", 401)
  return { account, actor }
}

/** Wraps a handler: CSRF origin check for mutations + uniform error responses. */
export function api<A extends unknown[]>(fn: (req: Request, ...a: A) => Promise<Response | object>) {
  return async (req: Request, ...a: A) => {
    try {
      if (!["GET", "HEAD"].includes(req.method)) {
        const origin = req.headers.get("origin")
        const host = (await headers()).get("host")
        if (!origin || new URL(origin).host !== host) throw new PermissionError("Bad origin", 403)
      }
      const out = await fn(req, ...a)
      return out instanceof Response ? out : NextResponse.json(out, { headers: { "Cache-Control": "no-store" } })
    } catch (e) {
      if (e instanceof PermissionError) return NextResponse.json({ error: e.message }, { status: e.status })
      console.error("[api]", e)
      return NextResponse.json({ error: "Server error" }, { status: 500 })
    }
  }
}

export async function readJson<T>(req: Request): Promise<T> {
  try { return await req.json() as T } catch { throw new PermissionError("Invalid JSON body", 400) }
}
