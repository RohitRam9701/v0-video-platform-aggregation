/**
 * OmniVid shared video library.
 *
 * One library per profile and content mode — accounts share the video platform
 * directory and aggregated feeds, while saved/collection/playlist/history,
 * follows, and recommendation signals remain mode-scoped.
 *
 * Persistence: localStorage. Structured to mirror the required database
 * separation (library → saved / collections / playlists / notes /
 * bookmarks / watch history / search history / recommendations /
 * followed platforms).
 */

import { isHydrated } from "@/lib/hydration";
import type { MediaItem } from "@/lib/aggregator/types";

export interface SavedVideo {
  id: string; // MediaItem.id
  profileId: string;
  title: string;
  creator: string;
  url: string;
  platformId: string;
  thumbnail?: string;
  /** Iframe-ready player URL for native playback (same as MediaItem.embedUrl). */
  embedUrl?: string;
  directMime?: string;
  /** Twitch embedding hostname, if applicable. */
  twitchChannel?: string;
  description?: string;
  tags?: string[];
  durationSeconds?: number;
  views?: number;
  likes?: number;
  viewers?: number;
  isLive?: boolean;
  kind?: "long" | "short" | "live";
  publishedAt?: string;
  pricing?: "free" | "paid";
  savedAt: string;
  visibility: Visibility;
}

export interface LikedVideo {
  id: string; // MediaItem.id
  profileId: string;
  title: string;
  creator: string;
  url: string;
  platformId: string;
  thumbnail?: string;
  embedUrl?: string;
  directMime?: string;
  twitchChannel?: string;
  description?: string;
  tags?: string[];
  durationSeconds?: number;
  views?: number;
  likes?: number;
  viewers?: number;
  isLive?: boolean;
  kind?: "long" | "short" | "live";
  publishedAt?: string;
  pricing?: "free" | "paid";
  likedAt: string;
}

export interface Collection {
  id: string;
  profileId: string;
  name: string;
  description?: string;
  /** Individual videos directly in this collection. */
  videoIds: string[];
  /** Video metadata snapshots keep collection items available even when they are not in Watch Later. */
  videoItems?: SavedVideo[];
  /** Playlists nested inside this collection. */
  playlistIds: string[];
  visibility: Visibility;
  createdAt: string;
}

export interface Playlist {
  id: string;
  profileId: string;
  /** The collection this playlist belongs to. */
  collectionId: string;
  name: string;
  videoIds: string[];
  /** Video metadata snapshots keep playlist items playable even when not saved separately. */
  videoItems?: SavedVideo[];
  visibility: Visibility;
  createdAt: string;
}

/** Membership tier a viewer holds on a channel. */
export type MembershipTier = "free" | "paid";

/** A viewer's subscription to a creator's personal videos. Separate from community membership and following. */
export interface ChannelSubscription {
  id: string;
  profileId: string;
  channel: string;
  tier: MembershipTier;
  subscribedAt: string;
}

/** A viewer's membership on a channel. A channel can have both a free and a
 *  paid membership; joining either records the tier. */
export interface ChannelMembership {
  id: string;
  profileId: string;
  /** Channel name the membership belongs to. */
  channel: string;
  tier: MembershipTier;
  joinedAt: string;
}

export interface VideoNote {
  id: string;
  profileId: string;
  videoId: string;
  videoTitle: string;
  content: string;
  /** Media metadata snapshot keeps the video card playable even if it is unsaved later. */
  mediaSnapshot?: MediaItem;
  createdAt: string;
}

export interface Bookmark {
  id: string;
  profileId: string;
  videoId: string;
  videoTitle: string;
  categoryIds: string[];
  createdAt: string;
}

export interface WatchHistoryEntry {
  id: string;
  profileId: string;
  videoId: string;
  videoTitle: string;
  /** Watch page URL (stored so history entries are playable). */
  url: string;
  platformId: string;
  creator: string;
  thumbnail?: string;
  embedUrl?: string;
  directMime?: string;
  twitchChannel?: string;
  description?: string;
  tags?: string[];
  durationSeconds?: number;
  views?: number;
  likes?: number;
  viewers?: number;
  isLive?: boolean;
  kind?: "long" | "short" | "live";
  publishedAt?: string;
  pricing?: "free" | "paid";
  watchedAt: string;
  progressSeconds: number;
}

export interface SearchHistoryEntry {
  id: string;
  profileId: string;
  query: string;
  searchedAt: string;
}

export interface FollowedPlatform {
  profileId: string;
  platformId: string;
}

export interface FollowedChannel {
  profileId: string;
  creator: string;
}

/** Content mode — normal and adult libraries are kept fully separate so the
 *  two modes never overlap (each mode has its own saved/liked/history/etc). */
export type LibraryMode = "normal" | "adult";

/** Privacy/visibility for saved content. */
export type Visibility = "private" | "public" | "unlisted";

/** The storage key is scoped by mode so normal and adult data never mix. */
const KEY_PREFIX = "omnvid.library.v1";

function storageKey(mode: LibraryMode): string {
  return `${KEY_PREFIX}.${mode}`;
}

interface LibraryData {
  saved: SavedVideo[];
  liked: LikedVideo[];
  collections: Collection[];
  playlists: Playlist[];
  notes: VideoNote[];
  bookmarks: Bookmark[];
  history: WatchHistoryEntry[];
  searchHistory: SearchHistoryEntry[];
  followed: FollowedPlatform[];
  followedChannels: FollowedChannel[];
  memberships: ChannelMembership[];
  subscriptions: ChannelSubscription[];
}

function emptyLibrary(): LibraryData {
  return {
    saved: [],
    liked: [],
    collections: [],
    playlists: [],
    notes: [],
    bookmarks: [],
    history: [],
    searchHistory: [],
    followed: [],
    followedChannels: [],
    memberships: [],
    subscriptions: [],
  };
}

function load(mode: LibraryMode = "normal"): LibraryData {
  if (typeof window === "undefined") return emptyLibrary();
  // Until the app hydrates, return the SSR-safe default so the first
  // client render matches the server HTML (avoids hydration mismatches
  // from persisted localStorage data the server never sees).
  if (!isHydrated()) return emptyLibrary();
  try {
    const raw = window.localStorage.getItem(storageKey(mode));
    if (!raw) return emptyLibrary();
    const parsed = { ...emptyLibrary(), ...(JSON.parse(raw) as Partial<LibraryData>) } as LibraryData;
    // Backward compat: add missing fields for old data.
    for (const v of parsed.saved) {
      if (!v.visibility) v.visibility = "private";
      if (v.embedUrl === undefined) v.embedUrl = undefined;
      if (v.tags === undefined) v.tags = [];
      if (v.isLive === undefined) v.isLive = false;
      if (v.kind === undefined) v.kind = "long";
      if (v.pricing === undefined) v.pricing = "free";
    }
    for (const c of parsed.collections) {
      if (!c.playlistIds) c.playlistIds = [];
      if (!c.visibility) c.visibility = "private";
    }
    for (const p of parsed.playlists) {
      if (!p.collectionId) p.collectionId = "";
      if (!p.visibility) p.visibility = "private";
    }
    if (!parsed.followedChannels) parsed.followedChannels = [];
    if (!parsed.subscriptions) parsed.subscriptions = [];
    for (const l of parsed.liked) {
      if (l.tags === undefined) l.tags = [];
      if (l.isLive === undefined) l.isLive = false;
      if (l.kind === undefined) l.kind = "long";
      if (l.pricing === undefined) l.pricing = "free";
    }
    for (const h of parsed.history) {
      if (h.tags === undefined) h.tags = [];
      if (h.isLive === undefined) h.isLive = false;
      if (h.kind === undefined) h.kind = "long";
      if (h.pricing === undefined) h.pricing = "free";
    }
    return parsed;
  } catch {
    return emptyLibrary();
  }
}

function save(data: LibraryData, mode: LibraryMode = "normal"): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(storageKey(mode), JSON.stringify(data));
  window.dispatchEvent(new Event("omnvid:library-changed"));
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

function fromMedia(profileId: string, item: MediaItem, visibility: Visibility = "private"): SavedVideo {
  return {
    id: item.id,
    profileId,
    title: item.title,
    creator: item.creator,
    url: item.url,
    platformId: item.platformId,
    thumbnail: item.thumbnail,
    embedUrl: item.embedUrl,
    directMime: item.directMime,
    twitchChannel: item.twitchChannel,
    description: item.description,
    tags: item.tags,
    durationSeconds: item.durationSeconds,
    views: item.views,
    likes: item.likes,
    viewers: item.viewers,
    isLive: item.isLive,
    kind: item.kind,
    publishedAt: item.publishedAt,
    pricing: item.pricing,
    savedAt: new Date().toISOString(),
    visibility,
  };
}

function fromMediaLiked(profileId: string, item: MediaItem): LikedVideo {
  return {
    id: item.id,
    profileId,
    title: item.title,
    creator: item.creator,
    url: item.url,
    platformId: item.platformId,
    thumbnail: item.thumbnail,
    embedUrl: item.embedUrl,
    directMime: item.directMime,
    twitchChannel: item.twitchChannel,
    description: item.description,
    tags: item.tags,
    durationSeconds: item.durationSeconds,
    views: item.views,
    likes: item.likes,
    viewers: item.viewers,
    isLive: item.isLive,
    kind: item.kind,
    publishedAt: item.publishedAt,
    pricing: item.pricing,
    likedAt: new Date().toISOString(),
  };
}

/* --------------------------------- Saved videos -------------------------------- */

export function listSaved(profileId: string, mode: LibraryMode = "normal"): SavedVideo[] {
  return load(mode).saved.filter((v) => v.profileId === profileId).sort((a, b) =>
    b.savedAt.localeCompare(a.savedAt),
  );
}

export function isSaved(profileId: string, videoId: string, mode: LibraryMode = "normal"): boolean {
  return load(mode).saved.some((v) => v.profileId === profileId && v.id === videoId);
}

export function saveVideo(
  profileId: string,
  item: MediaItem,
  mode: LibraryMode = "normal",
  visibility: Visibility = "private",
): void {
  const data = load(mode);
  if (data.saved.some((v) => v.profileId === profileId && v.id === item.id)) return;
  data.saved.push(fromMedia(profileId, item, visibility));
  save(data, mode);
}

export function unsaveVideo(profileId: string, videoId: string, mode: LibraryMode = "normal"): void {
  const data = load(mode);
  data.saved = data.saved.filter(
    (v) => !(v.profileId === profileId && v.id === videoId),
  );
  save(data, mode);
}

/** Alias for unsaveVideo — used by the library UI. */
export function deleteSaved(profileId: string, videoId: string, mode: LibraryMode = "normal"): void {
  unsaveVideo(profileId, videoId, mode);
}

export function toggleSave(
  profileId: string,
  item: MediaItem,
  mode: LibraryMode = "normal",
  visibility: Visibility = "private",
): boolean {
  if (isSaved(profileId, item.id, mode)) {
    unsaveVideo(profileId, item.id, mode);
    return false;
  }
  saveVideo(profileId, item, mode, visibility);
  return true;
}

/* --------------------------------- Liked videos -------------------------------- */

export function listLiked(profileId: string, mode: LibraryMode = "normal"): LikedVideo[] {
  return load(mode).liked
    .filter((v) => v.profileId === profileId)
    .sort((a, b) => b.likedAt.localeCompare(a.likedAt));
}

export function isLiked(profileId: string, videoId: string, mode: LibraryMode = "normal"): boolean {
  return load(mode).liked.some((v) => v.profileId === profileId && v.id === videoId);
}

export function likeVideo(profileId: string, item: MediaItem, mode: LibraryMode = "normal"): void {
  const data = load(mode);
  if (data.liked.some((v) => v.profileId === profileId && v.id === item.id)) return;
  data.liked.push(fromMediaLiked(profileId, item));
  save(data, mode);
}

export function unlikeVideo(profileId: string, videoId: string, mode: LibraryMode = "normal"): void {
  const data = load(mode);
  data.liked = data.liked.filter(
    (v) => !(v.profileId === profileId && v.id === videoId),
  );
  save(data, mode);
}

export function toggleLike(profileId: string, item: MediaItem, mode: LibraryMode = "normal"): boolean {
  if (isLiked(profileId, item.id, mode)) {
    unlikeVideo(profileId, item.id, mode);
    return false;
  }
  likeVideo(profileId, item, mode);
  return true;
}

/* --------------------------------- Collections -------------------------------- */

export function listCollections(profileId: string, mode: LibraryMode = "normal"): Collection[] {
  return load(mode)
    .collections.filter((c) => c.profileId === profileId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function createCollection(
  profileId: string,
  name: string,
  description?: string,
  mode: LibraryMode = "normal",
  visibility: Visibility = "private",
): Collection {
  const data = load(mode);
  const collection: Collection = {
    id: uid("col"),
    profileId,
    name: name.trim() || "New Collection",
    description,
    videoIds: [],
    playlistIds: [],
    visibility,
    createdAt: new Date().toISOString(),
  };
  data.collections.push(collection);
  save(data, mode);
  return collection;
}

export function updateCollection(
  profileId: string,
  collectionId: string,
  patch: Partial<Pick<Collection, "name" | "description" | "visibility">>,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const collection = data.collections.find(
    (c) => c.id === collectionId && c.profileId === profileId,
  );
  if (!collection) throw new Error("Collection not found.");
  Object.assign(collection, patch);
  save(data, mode);
}

/** Rename a collection. */
export function renameCollection(
  profileId: string,
  collectionId: string,
  name: string,
  mode: LibraryMode = "normal",
): void {
  updateCollection(profileId, collectionId, { name }, mode);
}

/** Set the visibility (privacy) of a collection. */
export function setCollectionVisibility(
  profileId: string,
  collectionId: string,
  visibility: Visibility,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const collection = data.collections.find(
    (c) => c.id === collectionId && c.profileId === profileId,
  );
  if (!collection) throw new Error("Collection not found.");
  collection.visibility = visibility;
  save(data, mode);
}

export function deleteCollection(profileId: string, collectionId: string, mode: LibraryMode = "normal"): void {
  const data = load(mode);
  data.collections = data.collections.filter(
    (c) => !(c.id === collectionId && c.profileId === profileId),
  );
  // Keep playlists as standalone when their parent collection is deleted.
  for (const playlist of data.playlists) {
    if (playlist.profileId === profileId && playlist.collectionId === collectionId) {
      playlist.collectionId = "";
    }
  }
  save(data, mode);
}

/** Get all playlists inside a specific collection. */
export function getCollectionPlaylists(
  profileId: string,
  collectionId: string,
  mode: LibraryMode = "normal",
): Playlist[] {
  return load(mode)
    .playlists.filter(
      (p) => p.profileId === profileId && p.collectionId === collectionId,
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function addToCollection(
  profileId: string,
  collectionId: string,
  videoId: string,
  mode: LibraryMode = "normal",
  item?: MediaItem,
): void {
  const data = load(mode);
  const collection = data.collections.find(
    (c) => c.id === collectionId && c.profileId === profileId,
  );
  if (!collection) throw new Error("Collection not found.");
  if (!collection.videoIds.includes(videoId)) collection.videoIds.push(videoId);
  // Keep a playable metadata snapshot in the collection itself. A collection
  // must not depend on the video also being present in Watch Later.
  if (item) {
    collection.videoItems ??= [];
    const snapshot = fromMedia(profileId, item, "private");
    const existingIndex = collection.videoItems.findIndex((video) => video.id === videoId);
    if (existingIndex >= 0) collection.videoItems[existingIndex] = snapshot;
    else collection.videoItems.push(snapshot);
  }
  save(data, mode);
}

export function removeFromCollection(
  profileId: string,
  collectionId: string,
  videoId: string,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const collection = data.collections.find(
    (c) => c.id === collectionId && c.profileId === profileId,
  );
  if (!collection) return;
  collection.videoIds = collection.videoIds.filter((id) => id !== videoId);
  save(data, mode);
}

/* --------------------------------- Playlists --------------------------------- */

/** Set the visibility (privacy) of a saved video. */
export function setSavedVisibility(
  profileId: string,
  videoId: string,
  visibility: Visibility,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const saved = data.saved.find(
    (v) => v.profileId === profileId && v.id === videoId,
  );
  if (!saved) return;
  saved.visibility = visibility;
  save(data, mode);
}

/** List all playlists (optionally filtered by collection). */
export function listPlaylists(profileId: string, mode: LibraryMode = "normal", collectionId?: string): Playlist[] {
  const list = load(mode)
    .playlists.filter((p) => p.profileId === profileId);
  return collectionId
    ? list.filter((p) => p.collectionId === collectionId)
    : list;
}

/** Legacy alias kept for backward compat. */
export function listPlaylistsCompat(profileId: string, mode: LibraryMode = "normal"): Playlist[] {
  return listPlaylists(profileId, mode);
}

export function createPlaylist(
  profileId: string,
  collectionId: string,
  name: string,
  mode: LibraryMode = "normal",
  visibility: Visibility = "private",
): Playlist {
  const data = load(mode);
  const playlist: Playlist = {
    id: uid("pl"),
    profileId,
    collectionId,
    name: name.trim() || "New Playlist",
    videoIds: [],
    visibility,
    createdAt: new Date().toISOString(),
  };
  data.playlists.push(playlist);
  // Add the playlist to its collection.
  const collection = data.collections.find(
    (c) => c.id === collectionId && c.profileId === profileId,
  );
  if (collection && !collection.playlistIds.includes(playlist.id)) {
    collection.playlistIds.push(playlist.id);
  }
  save(data, mode);
  return playlist;
}

export function updatePlaylist(
  profileId: string,
  playlistId: string,
  patch: Partial<Pick<Playlist, "name" | "visibility">>,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const playlist = data.playlists.find(
    (p) => p.id === playlistId && p.profileId === profileId,
  );
  if (!playlist) throw new Error("Playlist not found.");
  Object.assign(playlist, patch);
  save(data, mode);
}

/** Set the visibility (privacy) of a playlist. */
export function setPlaylistVisibility(
  profileId: string,
  playlistId: string,
  visibility: Visibility,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const playlist = data.playlists.find(
    (p) => p.id === playlistId && p.profileId === profileId,
  );
  if (!playlist) throw new Error("Playlist not found.");
  playlist.visibility = visibility;
  save(data, mode);
}

export function deletePlaylist(profileId: string, playlistId: string, mode: LibraryMode = "normal"): void {
  const data = load(mode);
  data.playlists = data.playlists.filter(
    (p) => !(p.id === playlistId && p.profileId === profileId),
  );
  // Remove from the collection's playlistIds list.
  for (const c of data.collections) {
    c.playlistIds = c.playlistIds.filter((id) => id !== playlistId);
  }
  save(data, mode);
}

/** Attach a playlist to a collection, or detach it when collectionId is empty. */
export function setPlaylistCollection(
  profileId: string,
  playlistId: string,
  collectionId: string,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const playlist = data.playlists.find(
    (p) => p.id === playlistId && p.profileId === profileId,
  );
  if (!playlist) throw new Error("Playlist not found.");
  if (collectionId) {
    const target = data.collections.find(
      (c) => c.id === collectionId && c.profileId === profileId,
    );
    if (!target) throw new Error("Collection not found.");
  }
  for (const collection of data.collections) {
    collection.playlistIds = collection.playlistIds.filter((id) => id !== playlistId);
  }
  playlist.collectionId = collectionId;
  if (collectionId) {
    const target = data.collections.find((c) => c.id === collectionId && c.profileId === profileId);
    if (target && !target.playlistIds.includes(playlistId)) target.playlistIds.push(playlistId);
  }
  save(data, mode);
}

export function addToPlaylist(profileId: string, playlistId: string, videoId: string, mode: LibraryMode = "normal", item?: MediaItem): void {
  const data = load(mode);
  const playlist = data.playlists.find(
    (p) => p.id === playlistId && p.profileId === profileId,
  );
  if (!playlist) throw new Error("Playlist not found.");
  if (!playlist.videoIds.includes(videoId)) playlist.videoIds.push(videoId);
  // Keep the playable video details with the playlist, independent of Watch Later.
  if (item) {
    playlist.videoItems ??= [];
    const snapshot = fromMedia(profileId, item, "private");
    const existingIndex = playlist.videoItems.findIndex((video) => video.id === videoId);
    if (existingIndex >= 0) playlist.videoItems[existingIndex] = snapshot;
    else playlist.videoItems.push(snapshot);
  }
  save(data, mode);
}

export function removeFromPlaylist(
  profileId: string,
  playlistId: string,
  videoId: string,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const playlist = data.playlists.find(
    (p) => p.id === playlistId && p.profileId === profileId,
  );
  if (!playlist) return;
  playlist.videoIds = playlist.videoIds.filter((id) => id !== videoId);
  if (playlist.videoItems) playlist.videoItems = playlist.videoItems.filter((video) => video.id !== videoId);
  save(data, mode);
}

/** Rename a playlist. */
export function renamePlaylist(
  profileId: string,
  playlistId: string,
  name: string,
  mode: LibraryMode = "normal",
): void {
  updatePlaylist(profileId, playlistId, { name }, mode);
}

/** Move a video up or down within a playlist's order. direction: -1 = up, 1 = down. */
export function movePlaylistItem(
  profileId: string,
  playlistId: string,
  videoId: string,
  direction: -1 | 1,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const playlist = data.playlists.find(
    (p) => p.id === playlistId && p.profileId === profileId,
  );
  if (!playlist) return;
  const idx = playlist.videoIds.indexOf(videoId);
  if (idx === -1) return;
  const newIdx = idx + direction;
  if (newIdx < 0 || newIdx >= playlist.videoIds.length) return;
  const [item] = playlist.videoIds.splice(idx, 1);
  playlist.videoIds.splice(newIdx, 0, item);
  save(data, mode);
}

/* ----------------------------------- Notes ------------------------------------ */

export function listNotes(profileId: string, mode: LibraryMode = "normal"): VideoNote[] {
  return load(mode)
    .notes.filter((n) => n.profileId === profileId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createNote(
  profileId: string,
  videoId: string,
  videoTitle: string,
  content: string,
  mode: LibraryMode = "normal",
  mediaSnapshot?: MediaItem,
): VideoNote {
  const data = load(mode);
  const note: VideoNote = {
    id: uid("note"),
    profileId,
    videoId,
    videoTitle,
    content,
    mediaSnapshot,
    createdAt: new Date().toISOString(),
  };
  data.notes.push(note);
  save(data, mode);
  return note;
}

export function updateNote(
  profileId: string,
  noteId: string,
  patch: Partial<Pick<VideoNote, "videoTitle" | "content">>,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const note = data.notes.find((n) => n.id === noteId && n.profileId === profileId);
  if (!note) throw new Error("Note not found.");
  if (patch.content !== undefined) note.content = patch.content;
  if (patch.videoTitle !== undefined) note.videoTitle = patch.videoTitle;
  save(data, mode);
}

export function deleteNote(profileId: string, noteId: string, mode: LibraryMode = "normal"): void {
  const data = load(mode);
  data.notes = data.notes.filter((n) => !(n.id === noteId && n.profileId === profileId));
  save(data, mode);
}

/* ------------------------------------ Bookmarks -------------------------------- */

export function listBookmarks(profileId: string, mode: LibraryMode = "normal"): Bookmark[] {
  return load(mode)
    .bookmarks.filter((b) => b.profileId === profileId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createBookmark(
  profileId: string,
  videoId: string,
  videoTitle: string,
  categoryIds: string[],
  mode: LibraryMode = "normal",
): Bookmark {
  const data = load(mode);
  const bookmark: Bookmark = {
    id: uid("bm"),
    profileId,
    videoId,
    videoTitle,
    categoryIds,
    createdAt: new Date().toISOString(),
  };
  data.bookmarks.push(bookmark);
  save(data, mode);
  return bookmark;
}

export function deleteBookmark(profileId: string, bookmarkId: string, mode: LibraryMode = "normal"): void {
  const data = load(mode);
  data.bookmarks = data.bookmarks.filter(
    (b) => !(b.id === bookmarkId && b.profileId === profileId),
  );
  save(data, mode);
}

/* --------------------------------- History ------------------------------------ */

export function listHistory(profileId: string, mode: LibraryMode = "normal"): WatchHistoryEntry[] {
  return load(mode)
    .history.filter((h) => h.profileId === profileId)
    .sort((a, b) => b.watchedAt.localeCompare(a.watchedAt))
    .slice(0, 200);
}

export function recordWatch(
  profileId: string,
  item: MediaItem,
  progressSeconds: number,
  mode: LibraryMode = "normal",
): void {
  const data = load(mode);
  const existing = data.history.find(
    (h) => h.profileId === profileId && h.videoId === item.id,
  );
  if (existing) {
    existing.watchedAt = new Date().toISOString();
    existing.progressSeconds = Math.max(existing.progressSeconds, progressSeconds);
  } else {
    data.history.push({
      id: uid("hist"),
      profileId,
      videoId: item.id,
      videoTitle: item.title,
      url: item.url,
      platformId: item.platformId,
      creator: item.creator,
      thumbnail: item.thumbnail,
      embedUrl: item.embedUrl,
      directMime: item.directMime,
      twitchChannel: item.twitchChannel,
      description: item.description,
      tags: item.tags,
      durationSeconds: item.durationSeconds,
      views: item.views,
      likes: item.likes,
      viewers: item.viewers,
      isLive: item.isLive,
      kind: item.kind,
      publishedAt: item.publishedAt,
      pricing: item.pricing,
      watchedAt: new Date().toISOString(),
      progressSeconds,
    });
  }
  data.history = data.history.slice(-500);
  save(data, mode);
}

/** Convert a history entry back into a playable MediaItem. */
export function historyEntryToMediaItem(entry: WatchHistoryEntry): MediaItem {
  return {
    id: entry.videoId,
    platformId: entry.platformId,
    title: entry.videoTitle,
    creator: entry.creator,
    url: entry.url,
    thumbnail: entry.thumbnail,
    embedUrl: entry.embedUrl,
    directMime: entry.directMime,
    twitchChannel: entry.twitchChannel,
    description: entry.description,
    tags: entry.tags,
    durationSeconds: entry.durationSeconds,
    views: entry.views,
    likes: entry.likes,
    viewers: entry.viewers,
    isLive: entry.isLive ?? false,
    kind: entry.kind ?? "long",
    publishedAt: entry.publishedAt,
    pricing: entry.pricing ?? "free",
  };
}

/* ------------------------------- Search history ------------------------------- */

export function listSearchHistory(profileId: string, mode: LibraryMode = "normal"): SearchHistoryEntry[] {
  return load(mode)
    .searchHistory.filter((s) => s.profileId === profileId)
    .sort((a, b) => b.searchedAt.localeCompare(a.searchedAt))
    .slice(0, 50);
}

export function recordSearch(profileId: string, query: string, mode: LibraryMode = "normal"): void {
  const trimmed = query.trim();
  if (!trimmed) return;
  const data = load(mode);
  const existing = data.searchHistory.find(
    (s) => s.profileId === profileId && s.query === trimmed,
  );
  if (existing) {
    existing.searchedAt = new Date().toISOString();
  } else {
    data.searchHistory.push({
      id: uid("sh"),
      profileId,
      query: trimmed,
      searchedAt: new Date().toISOString(),
    });
  }
  data.searchHistory = data.searchHistory.slice(-100);
  save(data, mode);
}

export function deleteSearchHistory(profileId: string, entryId: string, mode: LibraryMode = "normal"): void {
  const data = load(mode);
  data.searchHistory = data.searchHistory.filter(
    (s) => !(s.id === entryId && s.profileId === profileId),
  );
  save(data, mode);
}

/* ------------------------------ Followed platforms ------------------------------ */

export function listFollowed(profileId: string, mode: LibraryMode = "normal"): string[] {
  return load(mode)
    .followed.filter((f) => f.profileId === profileId)
    .map((f) => f.platformId);
}

export function toggleFollowPlatform(profileId: string, platformId: string, mode: LibraryMode = "normal"): boolean {
  const data = load(mode);
  const index = data.followed.findIndex(
    (f) => f.profileId === profileId && f.platformId === platformId,
  );
  if (index >= 0) {
    data.followed.splice(index, 1);
    save(data, mode);
    return false;
  }
  data.followed.push({ profileId, platformId });
  save(data, mode);
  return true;
}

export function isFollowed(profileId: string, platformId: string, mode: LibraryMode = "normal"): boolean {
  return load(mode).followed.some(
    (f) => f.profileId === profileId && f.platformId === platformId,
  );
}

/* --------------------------- Followed channels ------------------------------ */

/** Check if a channel (by creator name) is followed by a profile. */
export function isFollowedChannel(profileId: string, creator: string, mode: LibraryMode = "normal"): boolean {
  if (!creator) return false;
  return load(mode).followedChannels.some(
    (f) => f.profileId === profileId && f.creator === creator,
  );
}

/** Toggle following a channel (by creator name). Returns true if now followed. */
export function listFollowedChannels(profileId: string, mode: LibraryMode = "normal"): string[] {
  return load(mode).followedChannels.filter((f) => f.profileId === profileId).map((f) => f.creator);
}

export function toggleFollowChannel(profileId: string, creator: string, mode: LibraryMode = "normal"): boolean {
  if (!creator) return false;
  const data = load(mode);
  const index = data.followedChannels.findIndex(
    (f) => f.profileId === profileId && f.creator === creator,
  );
  if (index >= 0) {
    data.followedChannels.splice(index, 1);
    save(data, mode);
    return false;
  }
  data.followedChannels.push({ profileId, creator });
  save(data, mode);
  return true;
}

/* --------------------------------- Recommendations ----------------------------- */

/**
 * Lightweight recommendation: recent saved/history plus followed platforms.
 * Not a trained model — labeled as a simple heuristic recommendation.
 */
export function recommendations(
  profileId: string,
  pool: MediaItem[],
  followed: string[],
  mode: LibraryMode = "normal",
): MediaItem[] {
  const savedIds = new Set(listSaved(profileId, mode).map((v) => v.id));
  const recent = new Set(listHistory(profileId, mode).map((h) => h.videoId));
  const platformSet = new Set(followed);

  const scored = pool
    .filter((item) => !savedIds.has(item.id))
    .map((item) => {
      let score = 0;
      if (platformSet.has(item.platformId)) score += 3;
      if (recent.has(item.id)) score += 2;
      score += Math.min(item.views ?? 0, 1_000_000) / 1_000_000;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 20).map((entry) => entry.item);
}

/** Global library search across saved videos, collections, playlists, notes. */
export function searchLibrary(
  profileId: string,
  query: string,
  mode: LibraryMode = "normal",
): {
  saved: SavedVideo[];
  collections: Collection[];
  playlists: Playlist[];
  notes: VideoNote[];
} {
  const data = load(mode);
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return {
      saved: data.saved.filter((v) => v.profileId === profileId),
      collections: data.collections.filter((c) => c.profileId === profileId),
      playlists: data.playlists.filter((p) => p.profileId === profileId),
      notes: data.notes.filter((n) => n.profileId === profileId),
    };
  }
  const match = (text: string) => text.toLowerCase().includes(needle);
  return {
    saved: data.saved.filter(
      (v) => v.profileId === profileId && (match(v.title) || match(v.creator)),
    ),
    collections: data.collections.filter(
      (c) => c.profileId === profileId && match(c.name),
    ),
    playlists: data.playlists.filter(
      (p) => p.profileId === profileId && match(p.name),
    ),
    notes: data.notes.filter(
      (n) =>
        n.profileId === profileId &&
        (match(n.content) || match(n.videoTitle)),
    ),
  };
}

/** Merge all library data for display/backup. */
export function exportLibrary(profileId: string) {
  return {
    saved: listSaved(profileId),
    liked: listLiked(profileId),
    collections: listCollections(profileId),
    playlists: listPlaylists(profileId),
    notes: listNotes(profileId),
    bookmarks: listBookmarks(profileId),
    history: listHistory(profileId),
    searchHistory: listSearchHistory(profileId),
    followed: listFollowed(profileId),
  };
}

/** All memberships for a channel (by channel name), across viewers. */
/** List personal-video subscriptions independently of followed channels and community memberships. */
export function listChannelSubscriptions(channel: string): ChannelSubscription[] {
  return load().subscriptions
    .filter(subscription => subscription.channel === channel)
    .sort((a, b) => a.subscribedAt.localeCompare(b.subscribedAt));
}

export function getChannelSubscription(profileId: string, channel: string): ChannelSubscription | undefined {
  return load().subscriptions.find(subscription => subscription.profileId === profileId && subscription.channel === channel);
}

export function subscribeToChannel(profileId: string, channel: string, tier: MembershipTier): ChannelSubscription {
  const data = load();
  const existing = data.subscriptions.find(subscription => subscription.profileId === profileId && subscription.channel === channel);
  if (existing) {
    if (tier === "paid") existing.tier = "paid";
    save(data);
    return existing;
  }
  const subscription: ChannelSubscription = {
    id: uid("sub"),
    profileId,
    channel,
    tier,
    subscribedAt: new Date().toISOString(),
  };
  data.subscriptions.push(subscription);
  save(data);
  return subscription;
}

export function unsubscribeFromChannel(profileId: string, channel: string): void {
  const data = load();
  data.subscriptions = data.subscriptions.filter(subscription => !(subscription.profileId === profileId && subscription.channel === channel));
  save(data);
}

export function listChannelMemberships(channel: string): ChannelMembership[] {
  return load()
    .memberships.filter((m) => m.channel === channel)
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
}

/** Whether the given profile has joined a tier of a channel. */
export function getMembership(
  profileId: string,
  channel: string,
): ChannelMembership | undefined {
  return load().memberships.find(
    (m) => m.profileId === profileId && m.channel === channel,
  );
}

/** Join a channel tier (free or paid). Joining the paid tier upgrades an
 *  existing free membership. Returns the resulting membership. */
export function joinMembership(
  profileId: string,
  channel: string,
  tier: MembershipTier,
): ChannelMembership {
  const data = load();
  const existing = data.memberships.find(
    (m) => m.profileId === profileId && m.channel === channel,
  );
  if (existing) {
    // Upgrade to paid if joining paid; free stays as-is otherwise.
    if (tier === "paid") {
      existing.tier = "paid";
      save(data);
      return existing;
    }
    return existing;
  }
  const membership: ChannelMembership = {
    id: uid("mem"),
    profileId,
    channel,
    tier,
    joinedAt: new Date().toISOString(),
  };
  data.memberships.push(membership);
  save(data);
  return membership;
}

/** Leave (cancel) a membership on a channel. */
export function leaveMembership(
  profileId: string,
  channel: string,
): void {
  const data = load();
  data.memberships = data.memberships.filter(
    (m) => !(m.profileId === profileId && m.channel === channel),
  );
  save(data);
}
