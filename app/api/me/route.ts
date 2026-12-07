import { api, accountsEnabled, clerkConfigured, requireAccount, currentActor } from "@/lib/auth"
import { getDb, dbConfigured } from "@/lib/db"
import { listProfiles } from "@/lib/services/profiles"
import { WORKSPACES, allowedWorkspaces } from "@/lib/workspaces"
import { auth } from "@clerk/nextjs/server"

export const GET = api(async () => {
  const status = { clerk: clerkConfigured(), database: dbConfigured() }
  if (!accountsEnabled()) return { mode: "guest", status, workspaces: WORKSPACES, profiles: [], activeProfile: null }
  const { userId } = await auth()
  if (!userId) return { mode: "signed_out", status, workspaces: WORKSPACES, profiles: [], activeProfile: null }
  const account = await requireAccount()
  const profiles = await listProfiles(getDb(), account.id)
  const actor = await currentActor(account.id)
  const active = profiles.find((p) => p.id === actor?.id) ?? null
  return {
    mode: "account", status, profiles, activeProfile: active,
    workspaces: active ? allowedWorkspaces(active.kind) : [],
    isOwner: active?.role === "owner" && active.kind === "adult",
  }
})
