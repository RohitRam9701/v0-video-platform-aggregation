import { and, eq, desc } from "drizzle-orm"
import type { Db } from "../db"
import { sections, videos, workspaceItems } from "../db/schema"
import { PermissionError, assertAddVideos, assertWorkspace, type ActorProfile } from "../permissions"
import { parseVideoUrl, resolveMetadata, type VideoMeta, type ParsedVideo } from "../video-meta"

export type MetaResolver = (p: ParsedVideo) => Promise<VideoMeta>

export async function addVideoByUrl(db: Db, actor: ActorProfile, input: { workspaceId: string; url: string; sectionId?: string | null }, resolver: MetaResolver = (p) => resolveMetadata(p)) {
  assertAddVideos(actor)
  assertWorkspace(actor, input.workspaceId)
  const parsed = parseVideoUrl(input.url)
  if (!parsed) throw new PermissionError("That doesn't look like a valid video URL", 400)

  if (input.sectionId) {
    const [s] = await db.select().from(sections).where(and(eq(sections.id, input.sectionId), eq(sections.profileId, actor.id), eq(sections.workspaceId, input.workspaceId)))
    if (!s) throw new PermissionError("Section not found", 404)
  }

  let [video] = await db.select().from(videos).where(eq(videos.canonicalUrl, parsed.canonicalUrl))
  if (!video) {
    const meta = await resolver(parsed)
    ;[video] = await db.insert(videos).values({
      canonicalUrl: parsed.canonicalUrl, provider: parsed.provider, providerVideoId: parsed.providerVideoId,
      title: meta.title.slice(0, 300), channel: meta.channel?.slice(0, 200) ?? null, thumbnail: meta.thumbnail, embedUrl: parsed.embedUrl,
    }).onConflictDoNothing().returning()
    if (!video) [video] = await db.select().from(videos).where(eq(videos.canonicalUrl, parsed.canonicalUrl))
  }

  const [item] = await db.insert(workspaceItems).values({
    profileId: actor.id, workspaceId: input.workspaceId, sectionId: input.sectionId ?? null, videoId: video.id,
  }).onConflictDoNothing().returning()
  if (!item) throw new PermissionError("This video is already in this workspace", 409)
  return { item, video }
}

export async function listItems(db: Db, actor: ActorProfile, workspaceId: string) {
  assertWorkspace(actor, workspaceId)
  return db.select({ item: workspaceItems, video: videos }).from(workspaceItems)
    .innerJoin(videos, eq(videos.id, workspaceItems.videoId))
    .where(and(eq(workspaceItems.profileId, actor.id), eq(workspaceItems.workspaceId, workspaceId)))
    .orderBy(desc(workspaceItems.createdAt))
}

export async function removeItem(db: Db, actor: ActorProfile, itemId: string) {
  const res = await db.delete(workspaceItems).where(and(eq(workspaceItems.id, itemId), eq(workspaceItems.profileId, actor.id))).returning()
  if (!res.length) throw new PermissionError("Item not found", 404)
}

export async function moveItem(db: Db, actor: ActorProfile, itemId: string, sectionId: string | null) {
  const [it] = await db.select().from(workspaceItems).where(and(eq(workspaceItems.id, itemId), eq(workspaceItems.profileId, actor.id)))
  if (!it) throw new PermissionError("Item not found", 404)
  if (sectionId) {
    const [s] = await db.select().from(sections).where(and(eq(sections.id, sectionId), eq(sections.profileId, actor.id), eq(sections.workspaceId, it.workspaceId)))
    if (!s) throw new PermissionError("Section not found", 404)
  }
  await db.update(workspaceItems).set({ sectionId }).where(eq(workspaceItems.id, itemId))
}
