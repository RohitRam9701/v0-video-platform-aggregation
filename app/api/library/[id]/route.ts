import { api, readJson, requireActor } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { moveItem, removeItem } from "@/lib/services/library"

type Ctx = { params: Promise<{ id: string }> }

export const PATCH = api(async (req, { params }: Ctx) => {
  const { actor } = await requireActor()
  const { sectionId } = await readJson<{ sectionId?: string | null }>(req)
  await moveItem(getDb(), actor, (await params).id, sectionId ?? null)
  return { ok: true }
})

export const DELETE = api(async (_req, { params }: Ctx) => {
  const { actor } = await requireActor()
  await removeItem(getDb(), actor, (await params).id)
  return { ok: true }
})
