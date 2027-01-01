/**
 * OmniVid native (uploaded) videos.
 *
 * Lets a profile upload its own private videos directly into OmniVid. The
 * video binary is stored through a pluggable **storage provider** (local
 * IndexedDB, Telegram, WebDAV, … — see `lib/native-storage`), so a user who
 * owns no server can keep their videos on a cloud drive while they stay
 * active and playable in the app. Metadata — heading, description, hashtags,
 * upload time, channel, view count, likes and comments — lives in localStorage,
 * consistent with the rest of the app's local-only persistence.
 *
 * No backend, no external service owned by the user: the storage backend is
 * chosen per profile and configured in-app.
 */

import { isHydrated } from "@/lib/hydration";
import {
  getActiveProvider,
  getProviderValues,
  resolveProvider,
} from "@/lib/native-storage/registry";
import type { StoredAsset } from "@/lib/native-storage/types";
import type { MediaItem } from "@/lib/aggregator/types";

/** The two content modes. Uploaded videos are kept separate per mode. */
export type NativeVideoMode = "normal" | "adult";

/** Whether an uploaded video is free or paid. */
export type NativeVideoPricing = "free" | "paid";
/** Visibility is independent of pricing and channel access. */
export type NativeVideoVisibility = "private" | "public";

/** The platform identity each mode's uploads appear under. */
export const MODE_PLATFORM_ID: Record<NativeVideoMode, string> = {
  normal: "prism",
  adult: "spectrum",
};

export interface NativeComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface NativeVideo {
  /** Locally unique id (uploads are not shared globally). */
  id: string;
  /** Profile that owns the upload. */
  ownerProfileId: string;
  /** Owning channel id, used to resolve its subscription and membership rules. */
  channelId?: string;
  /** Independent community channel id for Community Videos. */
  communityChannelId?: string;
  /** Which mode this upload belongs to. Keeps normal/adult data separate. */
  mode: NativeVideoMode;
  /** Platform id this upload appears under (prism / spectrum). */
  platformId: string;
  /** Video heading (user-supplied, required). */
  title: string;
  /** Optional description / notes. */
  description?: string;
  /** Hashtags / tags (user-supplied). */
  tags: string[];
  /**
   * Channel name — auto-stored from the owning profile. The user does NOT
   * create this (per spec: "I should not be able to create my channel name").
   */
  channel: string;
  /** Whether this upload belongs to the profile's Community channel
   *  (community-uploaded videos) rather than the owner's personal channel. */
  community: boolean;
  /** Whether the video is free or paid. Free by default; the user can mark
   *  an upload as paid. Drives the Free / Paid filter in search. */
  pricing: NativeVideoPricing;
  /** Private uploads are owner-only; public uploads may be listed to viewers. */
  visibility: NativeVideoVisibility;
  /** Which channel access system governs this upload. */
  accessModel?: "subscription" | "membership";
  /** Paid price captured at upload time, in INR. */
  accessPrice?: number;
  /** Original file name on disk. */
  fileName: string;
  fileSize: number;
  mimeType: string;
  durationSeconds?: number;
  /** ISO timestamp recorded at upload time. */
  uploadedAt: string;
  /** Total play counts across the app (incremented when anyone watches). */
  views: number;
  likes: number;
  /** Download starts and donation-link opens recorded in this local metadata store. */
  downloadCount?: number;
  donationClickCount?: number;
  /** Whether the current browser has liked this video. */
  liked: boolean;
  /** Aggregate viewer rating and this browser's rating, stored locally. */
  ratingTotal?: number;
  ratingCount?: number;
  myRating?: number;
  /** Rating data scale version, used to migrate older five-point ratings. */
  ratingScale?: 10;
  /** Optional creator-provided donation or support URL. */
  donateUrl?: string;
  comments: NativeComment[];
  /** Present when the user attached an SRT subtitle file. */
  srt?: string;
  /* --------------------------- storage provider --------------------------- */
  /** Which storage provider holds the binary. */
  storageProviderId: string;
  /** Provider-specific asset id (bot file id, WebDAV path, local db key…). */
  assetId: string;
  /** Stable remote URL, if the provider exposes one (e.g. Telegram). */
  assetUrl?: string;
  /** Separate public sample/preview asset for Public Paid publishing. */
  previewAssetId?: string;
  previewStorageProviderId?: string;
  previewAssetUrl?: string;
  previewFileName?: string;
  previewFileSize?: number;
  previewMimeType?: string;
}

const META_KEY = "omnvid.native-videos.v1";

/* ------------------------------ localStorage meta ----------------------------- */

function loadMeta(): NativeVideo[] {
  if (typeof window === "undefined") return [];
  // Until the app hydrates, return the SSR-safe default so the first
  // client render matches the server HTML (avoids hydration mismatches
  // from persisted localStorage data the server never sees).
  if (!isHydrated()) return [];
  try {
    const raw = window.localStorage.getItem(META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as NativeVideo[];
    if (!Array.isArray(parsed)) return [];
    return migrateMeta(parsed);
  } catch {
    return [];
  }
}

/**
 * Backfill storage-provider fields for videos uploaded before the pluggable
 * storage provider refactor. Those older uploads stored the binary in the
 * browser's IndexedDB under key = the video `id` (with no `assetId` /
 * `storageProviderId` in the metadata). Without this, `getNativeVideoUrl`
 * would route to the local provider with `assetId = undefined`, and IndexedDB
 * throws "Failed to execute 'get' on 'IDBObjectStore': No key or key range
 * specified" — the video shows in the list but won't play. Pointing
 * `assetId` at the video id (where the old binary already lives) and marking
 * the provider as `local` makes those uploads playable again. Idempotent.
 */
function migrateMeta(videos: NativeVideo[]): NativeVideo[] {
  let changed = false;
  for (const video of videos) {
    if (!video.storageProviderId || !video.assetId) {
      // Old uploads: binary is in IndexedDB under the video id, local backend.
      if (!video.storageProviderId) video.storageProviderId = "local";
      if (!video.assetId) video.assetId = video.id;
      changed = true;
    }
    // Old uploads predate mode separation; default them to normal mode / Prism.
    if (!video.mode) {
      video.mode = "normal";
      video.platformId = MODE_PLATFORM_ID.normal;
      changed = true;
    }
    // Older uploads default to private so adding visibility never exposes existing files.
    if (video.visibility !== "private" && video.visibility !== "public") { video.visibility = "private"; changed = true; }
    // Old uploads predate the free/paid field; default them to free.
    if (!video.pricing) {
      video.pricing = "free";
      changed = true;
    }
    // Heal fields accessed during render/sort. A missing `uploadedAt` would
    // otherwise make listNativeVideos' `.sort(b.uploadedAt.localeCompare(...))`
    // throw "Cannot read properties of undefined", crashing the whole app
    // render (Browse / My Videos / every page) — even though the data is
    // intact in localStorage. Default them to safe values and persist.
    if (!video.uploadedAt || typeof video.uploadedAt !== "string") {
      video.uploadedAt = new Date(0).toISOString();
      changed = true;
    }
    if (typeof video.title !== "string") { video.title = "Untitled"; changed = true; }
    if (typeof video.channel !== "string") { video.channel = "Unknown"; changed = true; }
    if (typeof video.description !== "string") { video.description = ""; changed = true; }
    if (!Array.isArray(video.tags)) { video.tags = []; changed = true; }
    if (typeof video.durationSeconds !== "number") { video.durationSeconds = 0; changed = true; }
    if (typeof video.views !== "number") { video.views = 0; changed = true; }
    if (typeof video.likes !== "number") { video.likes = 0; changed = true; }
    if (typeof video.downloadCount !== "number") { video.downloadCount = 0; changed = true; }
    if (typeof video.donationClickCount !== "number") { video.donationClickCount = 0; changed = true; }
    if (typeof video.liked !== "boolean") { video.liked = false; changed = true; }
    if (typeof video.ratingTotal !== "number") { video.ratingTotal = 0; changed = true; }
    if (typeof video.ratingCount !== "number") { video.ratingCount = 0; changed = true; }
    if (typeof video.myRating !== "number") { video.myRating = 0; changed = true; }
    // Convert existing five-point ratings exactly once to the ten-point scale.
    if (video.ratingScale !== 10) {
      video.ratingTotal = (video.ratingTotal ?? 0) * 2;
      video.myRating = (video.myRating ?? 0) * 2;
      video.ratingScale = 10;
      changed = true;
    }
    if (!Array.isArray(video.comments)) { video.comments = []; changed = true; }
    if (typeof video.community !== "boolean") { video.community = false; changed = true; }
    if (!video.platformId) { video.platformId = MODE_PLATFORM_ID.normal; changed = true; }
    if (typeof video.fileName !== "string") { video.fileName = video.id; changed = true; }
    if (typeof video.fileSize !== "number") { video.fileSize = 0; changed = true; }
    if (typeof video.mimeType !== "string") { video.mimeType = "video/mp4"; changed = true; }
  }
  if (changed) saveMeta(videos);
  return videos;
}

function saveMeta(videos: NativeVideo[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(META_KEY, JSON.stringify(videos));
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

/** Strip leading "#" and whitespace from hashtag strings. */
export function normalizeTags(raw: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of raw) {
    const cleaned = tag.trim().replace(/^#+/, "").trim();
    const key = cleaned.toLowerCase();
    if (!cleaned || seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

/** Reads the duration of a video file by decoding its metadata. */
export function probeDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.HTMLMediaElement) {
      resolve(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    const cleanup = () => URL.revokeObjectURL(url);
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : undefined;
      cleanup();
      resolve(duration);
    };
    video.onerror = () => {
      cleanup();
      resolve(undefined);
    };
    video.src = url;
  });
}

/** Parse an SRT subtitle file into cues. */
export interface SrtCue {
  start: number; // seconds
  end: number; // seconds
  text: string;
}

export function parseSrt(raw: string): SrtCue[] {
  const cues: SrtCue[] = [];
  // Normalize line endings and split into blocks separated by blank lines.
  const text = raw.replace(/\r\n?/g, "\n").trim();
  if (!text) return cues;
  const blocks = text.split(/\n\s*\n/);
  for (const block of blocks) {
    const lines = block.split("\n").filter((line) => line.trim().length > 0);
    if (lines.length < 2) continue;
    // First line is usually the index (optional); find the timecode line.
    const timeLineIndex = lines.findIndex((line) => line.includes("-->"));
    if (timeLineIndex === -1) continue;
    const timeLine = lines[timeLineIndex];
    const match = timeLine.match(
      /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/,
    );
    if (!match) continue;
    const [, h1, m1, s1, ms1, h2, m2, s2, ms2] = match;
    const start =
      Number(h1) * 3600 + Number(m1) * 60 + Number(s1) + Number(ms1.padEnd(3, "0")) / 1000;
    const end =
      Number(h2) * 3600 + Number(m2) * 60 + Number(s2) + Number(ms2.padEnd(3, "0")) / 1000;
    const cueText = lines
      .slice(timeLineIndex + 1)
      .join(" ")
      .trim()
      .replace(/<[^>]+>/g, "");
    cues.push({ start, end, text: cueText });
  }
  return cues;
}

/** Format seconds as M:SS or H:MM:SS. */
export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(secs)}`
    : `${minutes}:${pad(secs)}`;
}

/* ---------------------------------- CRUD ------------------------------------- */

export function listNativeVideos(
  profileId: string,
  mode?: NativeVideoMode,
  community?: boolean,
): NativeVideo[] {
  return loadMeta()
    .filter(
      (v) =>
        v.ownerProfileId === profileId &&
        (!mode || v.mode === mode) &&
        (community === undefined || Boolean(v.community) === community),
    )
    .sort((a, b) => (b.uploadedAt ?? "").localeCompare(a.uploadedAt ?? ""));
}

/** True when a legacy record (pre community-flag) is treated as non-community. */
export function isCommunityUpload(video: NativeVideo): boolean {
  return Boolean(video.community);
}

export function getNativeVideo(id: string): NativeVideo | undefined {
  return loadMeta().find((v) => v.id === id);
}

/**
 * Resolves a playable URL for a stored video's binary by routing through its
 * storage provider. The caller must revoke the URL when done (for providers
 * that return a blob URL).
 */
export async function getNativeVideoUrl(id: string): Promise<string | null> {
  const video = getNativeVideo(id);
  if (!video) return null;
  // Defensive: never call a provider's resolveUrl with an empty assetId —
  // the local provider's IndexedDB `get(undefined)` throws
  // "No key or key range specified". (Old uploads are migrated to have an
  // assetId in loadMeta, but guard anyway.)
  if (!video.assetId) return null;
  const { provider, config } = resolveProvider(video.storageProviderId);
  const asset: StoredAsset = {
    assetId: video.assetId,
    url: video.assetUrl,
    size: video.fileSize,
    providerId: video.storageProviderId,
  };
  try {
    return await provider.resolveUrl(asset, config);
  } catch {
    return null;
  }
}

export interface UploadDetails {
  title: string;
  description?: string;
  tags: string[];
  srt?: string;
  /** Optional creator donation/support URL. */
  donateUrl?: string;
  /** Free or paid. Defaults to "free". */
  pricing?: NativeVideoPricing;
  accessModel?: "subscription" | "membership";
  accessPrice?: number;
  channelId?: string;
  communityChannelId?: string;
  visibility?: NativeVideoVisibility;
  /** Optional separate sample clip. Required when publishing a paid video publicly. */
  previewFile?: File;
}

/**
 * Stores a video file through the profile's active storage provider and
 * records its metadata. The channel is taken from the owning profile (the
 * user cannot set it). The upload time is recorded. The `mode` determines
 * which platform the upload belongs to (prism for normal, spectrum for
 * adult) and keeps the two modes' data separate.
 */
export async function saveNativeVideo(
  profileId: string,
  channel: string,
  file: File,
  details: UploadDetails,
  mode: NativeVideoMode = "normal",
  community = false,
): Promise<NativeVideo> {
  const { provider, config } = getActiveProvider(profileId);
  const asset = await provider.save(file, config);
  let previewAsset: StoredAsset | undefined;
  if (details.previewFile) {
    try {
      previewAsset = await provider.save(details.previewFile, config);
    } catch (error) {
      // Avoid leaving the original upload orphaned if its preview fails.
      try { await provider.delete(asset, config); } catch { /* best effort cleanup */ }
      throw error;
    }
  }

  const id = uid("up");
  const duration = await probeDuration(file);
  const video: NativeVideo = {
    id,
    ownerProfileId: profileId,
    channelId: details.channelId,
    communityChannelId: details.communityChannelId,
    mode,
    platformId: MODE_PLATFORM_ID[mode],
    title: details.title.trim() || file.name.replace(/\.[^.]+$/, ""),
    description: details.description?.trim() || undefined,
    tags: normalizeTags(details.tags),
    channel: channel.trim() || "My Channel",
    community,
    pricing: details.pricing ?? "free",
    visibility: details.visibility ?? "private",
    accessModel: details.accessModel ?? (community ? "membership" : "subscription"),
    accessPrice: details.accessPrice,
    fileName: file.name,
    fileSize: asset.size,
    mimeType: file.type || "video/mp4",
    durationSeconds: duration,
    uploadedAt: new Date().toISOString(),
    views: 0,
    likes: 0,
    liked: false,
    ratingTotal: 0,
    ratingCount: 0,
    myRating: 0,
    ratingScale: 10,
    donateUrl: details.donateUrl?.trim() || undefined,
    comments: [],
    srt: details.srt?.trim() ? details.srt : undefined,
    storageProviderId: asset.providerId,
    assetId: asset.assetId,
    assetUrl: asset.url,
    previewAssetId: previewAsset?.assetId,
    previewStorageProviderId: previewAsset?.providerId,
    previewAssetUrl: previewAsset?.url,
    previewFileName: details.previewFile?.name,
    previewFileSize: previewAsset?.size,
    previewMimeType: details.previewFile?.type || (previewAsset ? "video/mp4" : undefined),
  };

  const videos = loadMeta();
  videos.push(video);
  saveMeta(videos);
  return video;
}

/** Update visibility while preserving valid Personal/Community publishing rules. */
export function updateNativeVideoVisibility(id: string, visibility: NativeVideoVisibility): NativeVideo | undefined {
  const videos = loadMeta();
  const video = videos.find(item => item.id === id);
  if (!video) return undefined;
  video.visibility = visibility;
  // Personal private storage is owner-only and never paid. A public paid video
  // must have a separate preview asset before it can be listed as paid.
  if (!video.community && visibility === "private") video.pricing = "free";
  if (visibility === "public" && video.pricing === "paid" && !video.previewAssetId) video.pricing = "free";
  saveMeta(videos);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("omnvid:native-videos-changed"));
  return video;
}

export async function getNativeVideoPreviewUrl(id: string): Promise<string | null> {
  const video = getNativeVideo(id);
  if (!video?.previewAssetId || !video.previewStorageProviderId) return null;
  const config = getProviderValues(video.ownerProfileId, video.previewStorageProviderId);
  const { provider } = resolveProvider(video.previewStorageProviderId);
  const asset: StoredAsset = {
    assetId: video.previewAssetId,
    url: video.previewAssetUrl,
    size: video.previewFileSize ?? 0,
    providerId: video.previewStorageProviderId,
  };
  try { return await provider.resolveUrl(asset, config); } catch { return null; }
}

export async function deleteNativeVideo(id: string): Promise<void> {
  const video = getNativeVideo(id);
  if (!video) return;
  // Use the profile's stored config for that provider so cloud deletions work.
  const config = getProviderValues(video.ownerProfileId, video.storageProviderId);
  const { provider } = resolveProvider(video.storageProviderId);
  const asset: StoredAsset = {
    assetId: video.assetId,
    url: video.assetUrl,
    size: video.fileSize,
    providerId: video.storageProviderId,
  };
  try {
    await provider.delete(asset, config);
  } catch {
    // Deletion on the backend may fail (e.g. no message id); still remove the
    // local metadata so the video disappears from the app.
  }
  if (video.previewAssetId && video.previewStorageProviderId) {
    const previewConfig = getProviderValues(video.ownerProfileId, video.previewStorageProviderId);
    const { provider: previewProvider } = resolveProvider(video.previewStorageProviderId);
    try {
      await previewProvider.delete({
        assetId: video.previewAssetId,
        url: video.previewAssetUrl,
        size: video.previewFileSize ?? 0,
        providerId: video.previewStorageProviderId,
      }, previewConfig);
    } catch { /* best effort cleanup */ }
  }
  saveMeta(loadMeta().filter((v) => v.id !== id));
}

/** Increments the global view counter (called when a video is played). */
export function incrementViews(id: string): void {
  const videos = loadMeta();
  const video = videos.find((v) => v.id === id);
  if (!video) return;
  video.views += 1;
  saveMeta(videos);
}

/** Records a download start in this browser's local video metadata. */
export function recordNativeDownload(id: string): number {
  const videos = loadMeta();
  const video = videos.find((item) => item.id === id);
  if (!video) return 0;
  video.downloadCount = (video.downloadCount ?? 0) + 1;
  saveMeta(videos);
  return video.downloadCount;
}

/** Records an opening of the creator's donation URL, not a confirmed payment. */
export function recordNativeDonationClick(id: string): number {
  const videos = loadMeta();
  const video = videos.find((item) => item.id === id);
  if (!video) return 0;
  video.donationClickCount = (video.donationClickCount ?? 0) + 1;
  saveMeta(videos);
  return video.donationClickCount;
}

/** Stores this browser's 1–10 rating and updates the aggregate. */
export function rateNativeVideo(id: string, rating: number): { ratingTotal: number; ratingCount: number; myRating: number } | null {
  const normalized = Math.max(1, Math.min(10, Math.round(rating)));
  const videos = loadMeta();
  const video = videos.find((item) => item.id === id);
  if (!video) return null;
  const previous = video.myRating ?? 0;
  if (previous > 0) video.ratingTotal = Math.max(0, (video.ratingTotal ?? 0) - previous);
  else video.ratingCount = (video.ratingCount ?? 0) + 1;
  video.myRating = normalized;
  video.ratingScale = 10;
  video.ratingTotal = (video.ratingTotal ?? 0) + normalized;
  saveMeta(videos);
  return { ratingTotal: video.ratingTotal, ratingCount: video.ratingCount ?? 0, myRating: normalized };
}

/** Toggles the current browser's like; returns the new liked state. */
export function toggleLike(id: string): boolean {
  const videos = loadMeta();
  const video = videos.find((v) => v.id === id);
  if (!video) return false;
  if (video.liked) {
    video.liked = false;
    video.likes = Math.max(0, video.likes - 1);
  } else {
    video.liked = true;
    video.likes += 1;
  }
  saveMeta(videos);
  return video.liked;
}

export function addComment(id: string, author: string, text: string): NativeComment | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const videos = loadMeta();
  const video = videos.find((v) => v.id === id);
  if (!video) return null;
  const comment: NativeComment = {
    id: uid("cm"),
    author: author.trim() || "Anonymous",
    text: trimmed,
    createdAt: new Date().toISOString(),
  };
  video.comments.unshift(comment);
  saveMeta(videos);
  return comment;
}

export function deleteComment(id: string, commentId: string): void {
  const videos = loadMeta();
  const video = videos.find((v) => v.id === id);
  if (!video) return;
  video.comments = video.comments.filter((c) => c.id !== commentId);
  saveMeta(videos);
}

/**
 * The short-form video category. Broadly this spans **15 seconds to 3
 * minutes** (SHORT_VIDEO_MAX_SECONDS); the primary duration range within it
 * is **15–60 seconds** (SHORT_VIDEO_PRIMARY_MAX_SECONDS).
 *
 * A video whose length is at or below SHORT_VIDEO_MAX_SECONDS is treated as
 * short-form; anything longer is long-form. This is the single definition
 * used across the feed, the channel page and search so an upload is always
 * classified the same way everywhere.
 */
export const SHORT_VIDEO_MAX_SECONDS = 180; // 3 minutes — broad short-form upper bound
export const SHORT_VIDEO_PRIMARY_MAX_SECONDS = 60; // 15–60s is the primary short range

/** Classify a video as "short" or "long" by its duration. Videos with no
 *  known duration fall back to long-form (the safer default). */
export function videoKind(durationSeconds?: number): "short" | "long" {
  if (durationSeconds == null || !Number.isFinite(durationSeconds)) return "long";
  return durationSeconds <= SHORT_VIDEO_MAX_SECONDS ? "short" : "long";
}

/**
 * Converts a profile's uploaded videos for a given mode into MediaItems so
 * they can appear in the feed/search like any other provider's videos. The
 * `url` is a `native:<id>` marker that the VideoStage resolves to the real
 * playable URL via getNativeVideoUrl.
 */
export function nativeVideosToMediaItems(
  profileId: string,
  mode: NativeVideoMode,
): MediaItem[] {
  return listNativeVideos(profileId, mode).map((video) => ({
    id: video.id,
    platformId: video.platformId,
    title: video.title,
    creator: video.channel,
    url: `native:${video.id}`,
    description: video.description,
    tags: video.tags,
    durationSeconds: video.durationSeconds,
    views: video.views,
    likes: video.likes,
    ratingAverage: video.ratingCount ? (video.ratingTotal ?? 0) / video.ratingCount : undefined,
    ratingCount: video.ratingCount ?? 0,
    publishedAt: video.uploadedAt,
    isLive: false,
    kind: videoKind(video.durationSeconds),
    pricing: video.pricing,
  }));
}
