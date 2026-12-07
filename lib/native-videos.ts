/**
 * OmniVid native (uploaded) videos.
 *
 * Lets a profile upload its own private videos directly into OmniVid. Each
 * video's binary is stored client-side in IndexedDB (localStorage cannot hold
 * large blobs), while the metadata — heading, description, hashtags, upload
 * time, channel, view count, likes and comments — lives in localStorage,
 * consistent with the rest of the app's local-only persistence.
 *
 * No backend, no external service: everything stays in this browser.
 */

export interface NativeComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface NativeVideo {
  /** Locally unique id (uploads- are not shared globally). */
  id: string;
  /** Profile that owns the upload. */
  ownerProfileId: string;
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
  /** Whether the current browser has liked this video. */
  liked: boolean;
  comments: NativeComment[];
  /** Present when the user attached an SRT subtitle file. */
  srt?: string;
}

const META_KEY = "omnvid.native-videos.v1";
const DB_NAME = "omnvid-native-videos";
const DB_VERSION = 1;
const BLOB_STORE = "blobs";

/* --------------------------------- IndexedDB ---------------------------------- */

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB."));
  });
  return dbPromise;
}

async function putBlob(id: string, blob: Blob): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, "readwrite");
    tx.objectStore(BLOB_STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getBlob(id: string): Promise<Blob | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, "readonly");
    const request = tx.objectStore(BLOB_STORE).get(id);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error);
  });
}

async function deleteBlob(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, "readwrite");
    tx.objectStore(BLOB_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* ------------------------------ localStorage meta ----------------------------- */

function loadMeta(): NativeVideo[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as NativeVideo[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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

export function listNativeVideos(profileId: string): NativeVideo[] {
  return loadMeta()
    .filter((v) => v.ownerProfileId === profileId)
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export function getNativeVideo(id: string): NativeVideo | undefined {
  return loadMeta().find((v) => v.id === id);
}

/** Resolves an object URL for a stored video's binary (caller must revoke). */
export async function getNativeVideoUrl(id: string): Promise<string | null> {
  const blob = await getBlob(id);
  if (!blob) return null;
  return URL.createObjectURL(blob);
}

export interface UploadDetails {
  title: string;
  description?: string;
  tags: string[];
  srt?: string;
}

/**
 * Stores a video file and its metadata. The channel is taken from the
 * owning profile (the user cannot set it). The upload time is recorded.
 */
export async function saveNativeVideo(
  profileId: string,
  channel: string,
  file: File,
  details: UploadDetails,
): Promise<NativeVideo> {
  const id = uid("up");
  const duration = await probeDuration(file);
  const video: NativeVideo = {
    id,
    ownerProfileId: profileId,
    title: details.title.trim() || file.name.replace(/\.[^.]+$/, ""),
    description: details.description?.trim() || undefined,
    tags: normalizeTags(details.tags),
    channel: channel.trim() || "My Channel",
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || "video/mp4",
    durationSeconds: duration,
    uploadedAt: new Date().toISOString(),
    views: 0,
    likes: 0,
    liked: false,
    comments: [],
    srt: details.srt?.trim() ? details.srt : undefined,
  };

  await putBlob(id, file);

  const videos = loadMeta();
  videos.push(video);
  saveMeta(videos);
  return video;
}

export async function deleteNativeVideo(id: string): Promise<void> {
  await deleteBlob(id);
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

/** Total storage size (bytes) of all stored video blobs. */
export async function totalStorageBytes(): Promise<number> {
  const videos = loadMeta();
  let total = 0;
  for (const video of videos) {
    const blob = await getBlob(video.id);
    if (blob) total += blob.size;
  }
  return total;
}
