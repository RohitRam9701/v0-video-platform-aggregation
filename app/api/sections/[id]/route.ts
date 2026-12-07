import { api, readJson, requireActor } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { deleteSection, updateSection } from "@/lib/services/sections"

type Ctx = { params: Promise<{ id: string }> }

export const PATCH = api(async (req, { params }: Ctx) => {
  const { actor } = await requireActor()
  const body = await readJson<{ name?: string; hidden?: boolean }>(req)
  return { section: await updateSection(getDb(), actor, (await params).id, body) }
})

export const DELETE = api(async (_req, { params }: Ctx) => {
  const { actor } = await requireActor()
  await deleteSection(getDb(), actor, (await params).id)
  return { ok: true }
})
