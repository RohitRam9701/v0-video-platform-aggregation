import { and, eq, max, asc } from "drizzle-orm"
import type { Db } from "../db"
import { sections } from "../db/schema"
import { PermissionError, assertWorkspace, type ActorProfile } from "../permissions"

export async function listSections(db: Db, actor: ActorProfile, workspaceId: string) {
  assertWorkspace(actor, workspaceId)
  return db.select().from(sections).where(and(eq(sections.profileId, actor.id), eq(sections.workspaceId, workspaceId))).orderBy(asc(sections.position), asc(sections.createdAt))
}

async function owned(db: Db, actor: ActorProfile, sectionId: string) {
  const [s] = await db.select().from(sections).where(and(eq(sections.id, sectionId), eq(sections.profileId, actor.id)))
  if (!s) throw new PermissionError("Section not found", 404)
  assertWorkspace(actor, s.workspaceId)
  return s
}

const cleanName = (n: string) => {
  const t = n.trim()
  if (!t || t.length > 50) throw new PermissionError("Section name must be 1-50 characters", 400)
  return t
}

export async function createSection(db: Db, actor: ActorProfile, workspaceId: string, name: string) {
  assertWorkspace(actor, workspaceId)
  const [{ m }] = await db.select({ m: max(sections.position) }).from(sections).where(and(eq(sections.profileId, actor.id), eq(sections.workspaceId, workspaceId)))
  const [s] = await db.insert(sections).values({ profileId: actor.id, workspaceId, name: cleanName(name), position: (m ?? -1) + 1 }).returning()
  return s
}

export async function updateSection(db: Db, actor: ActorProfile, sectionId: string, patch: { name?: string; hidden?: boolean }) {
  await owned(db, actor, sectionId)
  const set: Partial<typeof sections.$inferInsert> = {}
  if (patch.name !== undefined) set.name = cleanName(patch.name)
  if (patch.hidden !== undefined) set.hidden = patch.hidden
  const [s] = await db.update(sections).set(set).where(eq(sections.id, sectionId)).returning()
  return s
}

export async function deleteSection(db: Db, actor: ActorProfile, sectionId: string) {
  await owned(db, actor, sectionId)
  await db.delete(sections).where(eq(sections.id, sectionId))
}

/** Reorder sections of one workspace; ids not owned by the actor / workspace are rejected. */
export async function reorderSections(db: Db, actor: ActorProfile, workspaceId: string, orderedIds: string[]) {
  const current = await listSections(db, actor, workspaceId)
  const have = new Set(current.map((s) => s.id))
  if (orderedIds.length !== have.size || orderedIds.some((i) => !have.has(i)) || new Set(orderedIds).size !== orderedIds.length)
    throw new PermissionError("Invalid section order", 400)
  for (let i = 0; i < orderedIds.length; i++) await db.update(sections).set({ position: i }).where(eq(sections.id, orderedIds[i]))
}
