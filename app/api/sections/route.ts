import { api, readJson, requireActor } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { createSection, listSections } from "@/lib/services/sections"
import { PermissionError } from "@/lib/permissions"

export const GET = api(async (req) => {
  const { actor } = await requireActor()
  const ws = new URL(req.url).searchParams.get("workspace")
  if (!ws) throw new PermissionError("workspace required", 400)
  return { sections: await listSections(getDb(), actor, ws) }
})

export const POST = api(async (req) => {
  const { actor } = await requireActor()
  const { workspaceId, name } = await readJson<{ workspaceId?: string; name?: string }>(req)
  if (!workspaceId || typeof name !== "string") throw new PermissionError("workspaceId and name required", 400)
  return { section: await createSection(getDb(), actor, workspaceId, name) }
})
