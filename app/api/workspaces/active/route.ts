import { api, readJson, requireActor } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { setActiveWorkspace } from "@/lib/services/profiles"
import { PermissionError } from "@/lib/permissions"

export const POST = api(async (req) => {
  const { actor } = await requireActor()
  const { workspaceId } = await readJson<{ workspaceId?: string }>(req)
  if (!workspaceId) throw new PermissionError("workspaceId required", 400)
  await setActiveWorkspace(getDb(), actor, workspaceId)
  return { ok: true, workspaceId }
})
