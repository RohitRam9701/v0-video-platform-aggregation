import { api, readJson, requireActor } from "@/lib/auth"
import { getDb } from "@/lib/db"
import { deleteProfile, updateProfile } from "@/lib/services/profiles"

type Ctx = { params: Promise<{ id: string }> }

export const PATCH = api(async (req, { params }: Ctx) => {
  const { actor } = await requireActor()
  const body = await readJson<{ name?: string; avatar?: string; kind?: "adult" | "teen" | "child"; pin?: string | null }>(req)
  return { profile: await updateProfile(getDb(), actor, (await params).id, body) }
})

export const DELETE = api(async (_req, { params }: Ctx) => {
  const { actor } = await requireActor()
  await deleteProfile(getDb(), actor, (await params).id)
  return { ok: true }
})
