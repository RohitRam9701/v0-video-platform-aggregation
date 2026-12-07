import { api, readJson, requireActor } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { reorderSections } from "@/lib/services/sections"
import { PermissionError } from "@/lib/permissions"

export const POST = api(async (req) => {
  const { actor } = await requireActor()
  const { workspaceId, order } = await readJson<{ workspaceId?: string; order?: string[] }>(req)
  if (!workspaceId || !Array.isArray(order)) throw new PermissionError("workspaceId and order required", 400)
  await reorderSections(getDb(), actor, workspaceId, order)
  return { ok: true }
})
