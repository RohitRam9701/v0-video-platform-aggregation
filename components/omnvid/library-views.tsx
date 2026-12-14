"use client";

/**
 * Library section views — History, Playlists, Watch later (Saved) and Liked
 * videos. These render the profile's own collected videos as a feed grid so
 * they look and work like the rest of OmniVid (same VideoCard + player).
 *
 * They are reached from the left navigation rail (the sidebar), which is the
 * single place to find everything about the user's own channel.
 */

import { useEffect, useMemo, useState } from "react";
import {
  Clock,
  Heart,
  ListVideo,
  Play,
  Save,
  Trash2,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { StaticFeedGrid } from "@/components/feed-grid";
import { cn } from "@/lib/utils";
import { VideoCard } from "@/components/video-card";
import { VideoPlayer } from "@/components/video-player";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  createPlaylist,
  deletePlaylist,
  listCollections,
  historyEntryToMediaItem,
  listHistory,
  listLiked,
  listPlaylists,
  listSaved,
  setPlaylistCollection,
  unsaveVideo,
  unlikeVideo,
  type LikedVideo,
  type Playlist,
  type SavedVideo,
  type WatchHistoryEntry,
} from "@/lib/library";
import { listNativeVideos, type NativeVideo } from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";
import { nativeVideosToMediaItems } from "@/lib/native-videos";
import { platformById } from "@/lib/platforms";
import type { MediaItem } from "@/lib/aggregator/types";

/** Convert a saved/liked library entry into a playable MediaItem. */
function toMediaItem(entry: SavedVideo | LikedVideo): MediaItem {
  return {
    id: entry.id,
    platformId: entry.platformId,
    title: entry.title,
    creator: entry.creator,
    url: entry.url,
    thumbnail: entry.thumbnail,
    embedUrl: entry.embedUrl,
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

function SectionHeader({
  icon,
  title,
  count,
}: {
  icon: React.ReactNode;
  title: string;
  count?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {count !== undefined && (
        <span className="text-xs text-muted-foreground">{count}</span>
      )}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-10 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

/* --------------------------------- History --------------------------------- */

export function HistoryView() {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [playing, setPlaying] = useState<MediaItem | null>(null);
  const [syncTick, setSyncTick] = useState(0);

  const entries = useMemo(
    () => listHistory(activeProfile.id, mode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProfile.id, mode, syncTick],
  );
  const items = entries.map(historyEntryToMediaItem);

  const sync = () => {
    setSyncTick((n) => n + 1);
    refresh();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto w-full max-w-6xl p-4 lg:p-6">
          <SectionHeader
            icon={<Clock className="size-4" />}
            title="Watch history"
            count={entries.length}
          />
          {items.length === 0 ? (
            <EmptyState message="No watch history yet. Play a video and it will appear here." />
          ) : (
            <div className="mt-4">
              <StaticFeedGrid
                items={items}
              />
            </div>
          )}
        </div>
      </div>
      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}

/* --------------------------------- Saved --------------------------------- */

export function WatchLaterView() {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [playing, setPlaying] = useState<MediaItem | null>(null);
  const [syncTick, setSyncTick] = useState(0);

  const saved = useMemo(
    () => listSaved(activeProfile.id, mode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProfile.id, mode, syncTick],
  );
  const items = saved.map(toMediaItem);

  const sync = () => {
    setSyncTick((n) => n + 1);
    refresh();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto w-full max-w-6xl p-4 lg:p-6">
          <SectionHeader
            icon={<Save className="size-4" />}
            title="Watch later"
            count={saved.length}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Videos you saved to watch later, collected in one place.
          </p>
          {items.length === 0 ? (
            <div className="mt-4">
              <EmptyState message="No saved videos yet. Use the video actions menu (Save) to add videos here." />
            </div>
          ) : (
            <div className="mt-4">
              <StaticFeedGrid
                items={items}
              />
            </div>
          )}
        </div>
      </div>
      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}

/* --------------------------------- Liked --------------------------------- */

export function LikedView() {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [playing, setPlaying] = useState<MediaItem | null>(null);
  const [syncTick, setSyncTick] = useState(0);

  const liked = useMemo(
    () => listLiked(activeProfile.id, mode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProfile.id, mode, syncTick],
  );
  const items = liked.map(toMediaItem);

  const sync = () => {
    setSyncTick((n) => n + 1);
    refresh();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto w-full max-w-6xl p-4 lg:p-6">
          <SectionHeader
            icon={<Heart className="size-4" />}
            title="Liked videos"
            count={liked.length}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Videos you liked, kept separately from your watch-later list.
          </p>
          {items.length === 0 ? (
            <div className="mt-4">
              <EmptyState message="No liked videos yet. Use the video actions menu (Like) to add videos here." />
            </div>
          ) : (
            <div className="mt-4">
              <StaticFeedGrid
                items={items}
              />
            </div>
          )}
        </div>
      </div>
      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}

/* -------------------------------- Playlists -------------------------------- */

export function PlaylistsView() {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [playing, setPlaying] = useState<MediaItem | null>(null);
  const [syncTick, setSyncTick] = useState(0);
  const [newName, setNewName] = useState("");
  const [newCollectionId, setNewCollectionId] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const playlists = useMemo(
    () => listPlaylists(activeProfile.id, mode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProfile.id, mode, syncTick],
  );

  const sync = () => {
    setSyncTick((n) => n + 1);
    refresh();
  };

  useEffect(() => {
    const handleLibraryChange = () => setSyncTick((n) => n + 1);
    window.addEventListener("omnvid:library-changed", handleLibraryChange);
    return () => window.removeEventListener("omnvid:library-changed", handleLibraryChange);
  }, []);

  const handleCreate = () => {
    const name = newName.trim();
    if (!name) return;
    createPlaylist(activeProfile.id, newCollectionId, name, mode);
    setNewCollectionId("");
    setNewName("");
    sync();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto w-full max-w-6xl p-4 lg:p-6">
          <SectionHeader
            icon={<ListVideo className="size-4" />}
            title="Playlists"
            count={playlists.length}
          />

          {/* Create a playlist */}
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-border bg-card/40 p-3">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New playlist name"
              aria-label="New playlist name"
              className="h-8"
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            />
            <select value={newCollectionId} onChange={(e) => setNewCollectionId(e.target.value)} aria-label="Optional collection for new playlist" className="h-8 rounded-md border border-border bg-background px-2 text-xs">
              <option value="">No collection (standalone)</option>
              {listCollections(activeProfile.id, mode).map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
            </select>
            <Button size="sm" onClick={handleCreate} className="h-8 shrink-0">
              <Plus className="size-3.5" />
              Create
            </Button>
          </div>

          {playlists.length === 0 ? (
            <div className="mt-4">
              <EmptyState message="No playlists yet. Create one above to organise videos." />
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              {playlists.map((playlist) => {
                const isExpanded = expandedId === playlist.id;
                return (
                  <div
                    key={playlist.id}
                    className="overflow-hidden rounded-lg border border-border bg-card/40"
                  >
                    {/* Playlist header — click to unfold */}
                    <div className="flex items-center gap-2 p-4">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : playlist.id)}
                        className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                        aria-label={isExpanded ? "Collapse" : "Expand"}
                      >
                        <ListVideo className={cn("size-4", isExpanded && "rotate-90")} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : playlist.id)}
                        className="text-sm font-semibold text-foreground hover:text-primary"
                      >
                        {playlist.name}
                      </button>
                      <span className="ml-auto text-xs text-muted-foreground">
                        {playlist.videoIds.length} videos
                      </span>
                      <select value={playlist.collectionId || ""} onChange={(e) => { setPlaylistCollection(activeProfile.id, playlist.id, e.target.value, mode); sync(); }} aria-label={`Collection for ${playlist.name}`} className="h-8 max-w-40 rounded-md border border-border bg-background px-2 text-xs">
                        <option value="">No collection</option>
                        {listCollections(activeProfile.id, mode).map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
                      </select>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-destructive hover:text-destructive"
                        onClick={() => {
                          deletePlaylist(activeProfile.id, playlist.id, mode);
                          sync();
                        }}
                        aria-label="Delete playlist"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>

                    {isExpanded && (
                      <PlaylistContent
                        playlist={playlist}
                        mode={mode}
                        onPlay={setPlaying}
                        onChange={sync}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}

function PlaylistContent({
  playlist,
  mode,
  onPlay,
  onChange,
}: {
  playlist: Playlist;
  mode: ReturnType<typeof getActiveMode>;
  onPlay: (item: MediaItem) => void;
  onChange: () => void;
}) {
  const { activeProfile } = useOmnvid();
  const [syncTick, setSyncTick] = useState(0);

  const items = useMemo(() => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const saved = listSaved(activeProfile.id, mode);
    const history = listHistory(activeProfile.id, mode);
    const native = nativeVideosToMediaItems(listNativeVideos(activeProfile.id, mode));
    const map = new Map<string, MediaItem>();
    for (const v of saved) map.set(v.id, toMediaItem(v));
    for (const h of history) map.set(h.videoId, historyEntryToMediaItem(h));
    for (const item of native) map.set(item.id, item);
    for (const snapshot of playlist.videoItems ?? []) map.set(snapshot.id, toMediaItem(snapshot));
    return playlist.videoIds
      .map((id) => map.get(id))
      .filter((item): item is MediaItem => Boolean(item));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlist, activeProfile.id, mode, syncTick]);

  const sync = () => {
    setSyncTick((n) => n + 1);
    onChange();
  };

  return (
    <div className="border-t border-border bg-card/20 p-4">
      {items.length === 0 ? (
        <EmptyState message="This playlist is empty. Add videos from a video's actions menu." />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <li key={item.id}>
              <VideoCard item={item} onPlay={onPlay} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}


/* ------------------------------ Your videos ------------------------------ */
/* Re-exported so the nav can route "Your videos" to the existing panel. */
export { MyVideosPanel } from "@/components/omnvid/my-videos-panel";
export type { NativeVideo, SavedVideo };
