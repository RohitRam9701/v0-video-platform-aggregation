"use client";

/**
 * Library section views — History, Playlists, Watch later (Saved) and Liked
 * videos. These render the profile's own collected videos as a feed grid so
 * they look and work like the rest of OmniVid (same VideoCard + player).
 *
 * They are reached from the left navigation rail (the sidebar), which is the
 * single place to find everything about the user's own channel.
 */

import { useMemo, useState } from "react";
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
import { VideoCard } from "@/components/video-card";
import { VideoPlayer } from "@/components/video-player";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  createPlaylist,
  deletePlaylist,
  historyEntryToMediaItem,
  listHistory,
  listLiked,
  listPlaylists,
  listSaved,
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
    isLive: false,
    kind: "long",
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
                actions={(item) => (
                  <VideoActionsMenu profile={activeProfile} item={item} onChange={sync} />
                )}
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
                actions={(item) => (
                  <VideoActionsMenu profile={activeProfile} item={item} onChange={sync} />
                )}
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
                actions={(item) => (
                  <VideoActionsMenu profile={activeProfile} item={item} onChange={sync} />
                )}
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
  const [openPlaylist, setOpenPlaylist] = useState<Playlist | null>(null);

  const playlists = useMemo(
    () => listPlaylists(activeProfile.id, mode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProfile.id, mode, syncTick],
  );

  const sync = () => {
    setSyncTick((n) => n + 1);
    refresh();
  };

  const handleCreate = () => {
    const name = newName.trim();
    if (!name) return;
    createPlaylist(activeProfile.id, name, mode);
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
              {playlists.map((playlist) => (
                <div
                  key={playlist.id}
                  className="rounded-lg border border-border bg-card/40 p-4"
                >
                  <div className="flex items-center gap-2">
                    <ListVideo className="size-4" />
                    <button
                      type="button"
                      onClick={() => setOpenPlaylist(playlist)}
                      className="text-sm font-semibold text-foreground hover:underline"
                    >
                      {playlist.name}
                    </button>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {playlist.videoIds.length} videos
                    </span>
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
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Playlist detail dialog */}
      {openPlaylist && (
        <PlaylistDetailDialog
          playlist={openPlaylist}
          mode={mode}
          onClose={() => setOpenPlaylist(null)}
          onPlay={setPlaying}
          onChange={sync}
        />
      )}
      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}

function PlaylistDetailDialog({
  playlist,
  mode,
  onClose,
  onPlay,
  onChange,
}: {
  playlist: Playlist;
  mode: ReturnType<typeof getActiveMode>;
  onClose: () => void;
  onPlay: (item: MediaItem) => void;
  onChange: () => void;
}) {
  const { activeProfile } = useOmnvid();
  const [syncTick, setSyncTick] = useState(0);
  const [newUrl, setNewUrl] = useState("");

  // Resolve the playlist's video ids against saved + history + native videos.
  const items = useMemo(() => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const saved = listSaved(activeProfile.id, mode);
    const history = listHistory(activeProfile.id, mode);
    const native = listNativeVideos(activeProfile.id, mode);
    const map = new Map<string, MediaItem>();
    for (const v of saved) map.set(v.id, toMediaItem(v));
    for (const h of history) map.set(h.videoId, historyEntryToMediaItem(h));
    for (const n of native) {
      const item = nativeVideosToMediaItems(activeProfile.id, mode).find(
        (m) => m.id === n.id,
      );
      if (item) map.set(n.id, item);
    }
    return playlist.videoIds
      .map((id) => map.get(id))
      .filter((item): item is MediaItem => Boolean(item));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlist, activeProfile.id, mode, syncTick]);

  const sync = () => {
    setSyncTick((n) => n + 1);
    onChange();
  };

  const handleAddUrl = () => {
    // Adding a raw URL to a playlist requires a saved/history entry to resolve
    // against; we surface a helpful note instead of silently failing.
    setNewUrl("");
    if (typeof window !== "undefined") {
      window.alert(
        "Add videos to a playlist from a video's actions menu (Add to playlist).",
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={playlist.name}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-3xl flex-col gap-4 rounded-2xl bg-card p-5 shadow-2xl"
      >
        <div className="flex items-center gap-2">
          <ListVideo className="size-5" />
          <h2 className="text-base font-semibold">{playlist.name}</h2>
          <span className="ml-auto text-xs text-muted-foreground">
            {items.length} videos
          </span>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <Trash2 className="size-4" />
          </Button>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-border bg-card/40 p-2">
          <Play className="size-4 text-muted-foreground" />
          <Input
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="Add a video URL…"
            className="h-8"
            onKeyDown={(e) => e.key === "Enter" && handleAddUrl()}
          />
          <Button size="sm" onClick={handleAddUrl} className="h-8 shrink-0">
            Add
          </Button>
        </div>

        {items.length === 0 ? (
          <EmptyState message="This playlist is empty. Add videos from a video's actions menu." />
        ) : (
          <ScrollArea className="max-h-[50vh]">
            <ul className="flex flex-col gap-2">
              {items.map((item) => {
                const platform = platformById(item.platformId);
                return (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-lg border border-border bg-card/40 p-2"
                  >
                    <button
                      type="button"
                      onClick={() => onPlay(item)}
                      className="flex min-w-0 flex-1 flex-col text-left"
                    >
                      <span className="truncate text-sm font-medium">{item.title}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {item.creator} · {platform?.name ?? item.platformId}
                      </span>
                    </button>
                    <VideoActionsMenu
                      profile={activeProfile}
                      item={item}
                      onChange={sync}
                    />
                  </li>
                );
              })}
            </ul>
          </ScrollArea>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ Your videos ------------------------------ */
/* Re-exported so the nav can route "Your videos" to the existing panel. */
export { MyVideosPanel } from "@/components/omnvid/my-videos-panel";
export type { NativeVideo, SavedVideo };
