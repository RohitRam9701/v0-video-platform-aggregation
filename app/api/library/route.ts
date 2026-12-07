import { api, readJson, requireActor } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { addVideoByUrl, listItems } from "@/lib/services/library"
import { PermissionError } from "@/lib/permissions"

export const GET = api(async (req) => {
  const { actor } = await requireActor()
  const ws = new URL(req.url).searchParams.get("workspace")
  if (!ws) throw new PermissionError("workspace required", 400)
  return { items: await listItems(getDb(), actor, ws) }
})

export const POST = api(async (req) => {
  const { actor } = await requireActor()
  const { workspaceId, url, sectionId } = await readJson<{ workspaceId?: string; url?: string; sectionId?: string | null }>(req)
  if (!workspaceId || typeof url !== "string" || url.length > 2000) throw new PermissionError("workspaceId and url required", 400)
  return await addVideoByUrl(getDb(), actor, { workspaceId, url, sectionId })
})
