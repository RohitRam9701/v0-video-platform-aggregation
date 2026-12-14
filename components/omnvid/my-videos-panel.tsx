"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Badge as BadgeIcon,
  Cloud,
  FolderOpen,
  ListVideo,
  Loader2,
  Trash2,
  Upload,
  Users,
  Crown,
  Video as VideoIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { UploadVideoDialog } from "@/components/omnvid/upload-video-dialog";
import { StorageDialog } from "@/components/omnvid/storage-dialog";
import { NativeVideoPlayer } from "@/components/native-video-player";
import { VideoCard as SharedVideoCard } from "@/components/video-card";
import type { MediaItem } from "@/lib/aggregator/types";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  deleteNativeVideo,
  listNativeVideos,
  videoKind,
  type NativeVideo,
} from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";
import {
  createCollection,
  createPlaylist,
  deleteCollection,
  listCollections,
  listPlaylists,
  setPlaylistCollection,
  joinMembership,
  leaveMembership,
  listChannelMemberships,
  getMembership,
  type MembershipTier,
} from "@/lib/library";

type Section = "long" | "short" | "collection" | "playlist";

export function MyVideosPanel() {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const platformName = mode === "adult" ? "Spectrum" : "Prism";
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const [playing, setPlaying] = useState<NativeVideo | null>(null);
  const [section, setSection] = useState<Section>("long");
  const [collections, setCollections] = useState<ReturnType<typeof listCollections>>([]);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [playlists, setPlaylists] = useState<ReturnType<typeof listPlaylists>>([]);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [newPlaylistCollectionId, setNewPlaylistCollectionId] = useState("");


  const videos = useMemo(
    () => listNativeVideos(activeProfile.id, mode),
    [activeProfile.id, mode, loading],
  );

  // Map for converting MediaItem back to NativeVideo when playing from a shared card.
  const videoById = useMemo(() => {
    const map = new Map<string, NativeVideo>();
    for (const v of videos) map.set(v.id, v);
    return map;
  }, [videos]);

  // onPlay for shared VideoCard — converts MediaItem back to NativeVideo.
  const handlePlayMediaItem = (item: MediaItem) => {
    const native = videoById.get(item.id);
    if (native) setPlaying(native);
  };

  useEffect(() => {
    setLoading(true);
    const handler = () => {
      refresh();
      setCollections(listCollections(activeProfile.id, mode));
      setPlaylists(listPlaylists(activeProfile.id, mode));
      setLoading(false);
    };
    window.addEventListener("omnvid:native-videos-changed", handler);
    window.addEventListener("omnvid:library-changed", handler);
    window.addEventListener("omnvid:profile-changed", handler);
    setCollections(listCollections(activeProfile.id, mode));
    setPlaylists(listPlaylists(activeProfile.id, mode));
    // Initial load.
    setLoading(false);
    return () => {
      window.removeEventListener("omnvid:native-videos-changed", handler);
      window.removeEventListener("omnvid:library-changed", handler);
      window.removeEventListener("omnvid:profile-changed", handler);
    };
  }, [activeProfile.id, mode, refresh]);

  const handleDelete = async (video: NativeVideo) => {
    if (!confirm(`Delete "${video.title}"? This removes the stored file and cannot be undone.`)) {
      return;
    }
    await deleteNativeVideo(video.id);
    refresh();
  };

  // Split uploads into long / short by duration. A video whose length exceeds
  // the short threshold is long-form; otherwise it is short and must NOT
  // appear under long videos.
  const longVideos = useMemo(
    () => videos.filter((v) => !v.community && videoKind(v.durationSeconds) === "long"),
    [videos],
  );
  const shortVideos = useMemo(
    () => videos.filter((v) => !v.community && videoKind(v.durationSeconds) === "short"),
    [videos],
  );
  const communityVideos = useMemo(
    () => videos.filter((v) => v.community !== undefined),
    [videos],
  );



  const handleCreateCollection = () => {
    if (!newCollectionName.trim()) return;
    createCollection(activeProfile.id, newCollectionName.trim(), mode);
    setCollections(listCollections(activeProfile.id, mode));
    setNewCollectionName("");
  };

  const handleCreatePlaylist = () => {
    const name = newPlaylistName.trim();
    if (!name) return;
    createPlaylist(activeProfile.id, newPlaylistCollectionId, name, mode);
    setPlaylists(listPlaylists(activeProfile.id, mode));
    setCollections(listCollections(activeProfile.id, mode));
    setNewPlaylistName("");
    setNewPlaylistCollectionId("");
  };

  const handlePlaylistCollectionChange = (playlistId: string, collectionId: string) => {
    setPlaylistCollection(activeProfile.id, playlistId, collectionId, mode);
    setPlaylists(listPlaylists(activeProfile.id, mode));
    setCollections(listCollections(activeProfile.id, mode));
  };

  const handleDeleteCollection = (collection: ReturnType<typeof listCollections>[0]) => {
    if (!confirm(`Delete collection "${collection.name}"?`)) return;
    deleteCollection(activeProfile.id, collection.id, mode);
    setCollections(listCollections(activeProfile.id, mode));
  };

  const handleJoin = (tier: MembershipTier) => {
    joinMembership(activeProfile.id, platformName, tier);
    setMembershipVersion((v) => v + 1);
  };

  const handleLeave = () => {
    leaveMembership(activeProfile.id, platformName);
    setMembershipVersion((v) => v + 1);
  };

  // Force membership + community sections to re-read localStorage.
  const [membershipVersion, setMembershipVersion] = useState(0);
  const myMembership = useMemo(() => {
    if (typeof window === "undefined") return undefined;
    return getMembership(activeProfile.id, platformName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfile.id, platformName, membershipVersion]);

  const memberships = useMemo(() => {
    if (typeof window === "undefined") return 0;
    return listChannelMemberships(platformName).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platformName, membershipVersion]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <FolderOpen className="size-5 text-primary" />
          <div className="flex flex-col">
            <h2 className="text-base font-semibold text-foreground">{platformName}</h2>
            <p className="text-xs text-muted-foreground">
              {videos.length} {videos.length === 1 ? "video" : "videos"} · channel uploads · {mode} mode
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setStorageOpen(true)} className="gap-1.5">
            <Cloud className="size-3.5" />
            Storage
          </Button>
          <Button onClick={() => setUploadOpen(true)} size="sm" className="gap-1.5">
            <Upload className="size-4" />
            Upload video
          </Button>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-border px-4 py-2">
        <SectionButton active={section === "long"} onClick={() => setSection("long")} icon={<VideoIcon className="size-3.5" />} label="Long videos" count={longVideos.length} />
        <SectionButton active={section === "short"} onClick={() => setSection("short")} icon={<VideoIcon className="size-3.5" />} label="Short videos" count={shortVideos.length} />
        <SectionButton active={section === "collection"} onClick={() => setSection("collection")} icon={<FolderOpen className="size-3.5" />} label="Collection" count={collections.length} />
        <SectionButton active={section === "playlist"} onClick={() => setSection("playlist")} icon={<ListVideo className="size-3.5" />} label="Playlist" count={playlists.length} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : section === "long" ? (
          <VideoGrid videos={longVideos} platformName={platformName} mode={mode} onPlay={handlePlayMediaItem} onDelete={handleDelete} emptyTitle="No long videos yet" emptyDescription={`Upload a video longer than the short-video threshold to list it under ${platformName} Long videos.`} uploadOpen={setUploadOpen} />
        ) : section === "short" ? (
          <VideoGrid videos={shortVideos} platformName={platformName} mode={mode} onPlay={handlePlayMediaItem} onDelete={handleDelete} emptyTitle="No short videos yet" emptyDescription={`Upload a short video (up to the short-video threshold) to list it under ${platformName} Short videos.`} uploadOpen={setUploadOpen} />
        ) : section === "collection" ? (
          <CollectionSection
            collections={collections}
            videos={videos}
            platformName={platformName}
            mode={mode}
            newCollectionName={newCollectionName}
            onNewCollectionNameChange={setNewCollectionName}
            onCreateCollection={handleCreateCollection}
            onPlay={handlePlayMediaItem}
            onDeleteVideo={handleDelete}
            onDeleteCollection={handleDeleteCollection}
            playlists={playlists}
          />
        ) : (
          <PlaylistSection
            playlists={playlists}
            collections={collections}
            videos={videos}
            platformName={platformName}
            newPlaylistName={newPlaylistName}
            onNewPlaylistNameChange={setNewPlaylistName}
            newPlaylistCollectionId={newPlaylistCollectionId}
            onNewPlaylistCollectionChange={setNewPlaylistCollectionId}
            onCreatePlaylist={handleCreatePlaylist}
            onPlaylistCollectionChange={handlePlaylistCollectionChange}
            onPlay={handlePlayMediaItem}
          />
        )}

        {/* Community Channel section */}
        <div className="mt-8">
          <div className="mb-3 flex items-center gap-2">
            <Users className="size-5 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Community Videos</h3>
            <Badge variant="secondary" className="text-[11px]">Community</Badge>
            <span className="text-xs text-muted-foreground">
              · {communityVideos.length} {communityVideos.length === 1 ? "video" : "videos"}
            </span>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">
            A Community channel works like a normal channel, but is labelled
            “Community”. An allowed community can upload videos here on the same
            channel — toggle “Community channel” on the upload dialog to add one.
          </p>
          {communityVideos.length === 0 ? (
            <Empty>
              <EmptyMedia><Users className="size-6" /></EmptyMedia>
              <EmptyHeader>
                <EmptyTitle>No community videos yet</EmptyTitle>
                <EmptyDescription>Upload with the Community channel toggle on to add videos here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {communityVideos.map((video) => (
                <div key={video.id} className="relative">
                  <SharedVideoCard item={toMediaItem(video)} onPlay={handlePlayMediaItem} />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-2 size-6 bg-background/80 text-destructive hover:text-destructive backdrop-blur-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(video);
                    }}
                    aria-label="Delete video"
                    title="Delete video"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Membership section */}
        <div className="mt-8">
          <div className="mb-3 flex items-center gap-2">
            <Crown className="size-5 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Membership</h3>
            <Badge variant="secondary" className="text-[11px]">{memberships} members</Badge>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">
            Any user can join this channel's membership — free or paid.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {myMembership ? (
              <>
                <BadgeIcon className="size-4" style={{ color: myMembership.tier === "paid" ? "#7C3AED" : "#0EA5E9" }} />
                <span className="text-sm">
                  You are a <span className="font-medium">{myMembership.tier}</span> member
                  {myMembership.tier === "free" && " — upgrade to paid for the full experience."}
                </span>
                <Button variant="outline" size="sm" onClick={handleLeave}>Leave membership</Button>
                {myMembership.tier === "free" && (
                  <Button size="sm" onClick={() => handleJoin("paid")} className="gap-1.5">
                    <Crown className="size-3.5" /> Upgrade to paid
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={() => handleJoin("free")} className="gap-1.5">
                  <Users className="size-3.5" /> Join free
                </Button>
                <Button size="sm" onClick={() => handleJoin("paid")} className="gap-1.5">
                  <Crown className="size-3.5" /> Join paid
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <UploadVideoDialog open={uploadOpen} onOpenChange={setUploadOpen} />
      <StorageDialog open={storageOpen} onOpenChange={setStorageOpen} />
      <NativeVideoPlayer video={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}

function SectionButton({
  active,
  onClick,
  icon,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
  count: number;
}) {
  return (
    <Button
      type="button"
      variant={active ? "default" : "ghost"}
      size="sm"
      className="gap-1.5"
      onClick={onClick}
    >
      {icon}
      {label}
      <span className={`rounded px-1.5 text-[11px] ${active ? "bg-background/30" : "bg-muted"}`}>
        {count}
      </span>
    </Button>
  );
}

function toMediaItem(video: NativeVideo): MediaItem {
  return {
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
    isLive: false,
    kind: videoKind(video.durationSeconds),
    publishedAt: video.uploadedAt,
    pricing: video.pricing === "paid" ? "paid" : "free",
  };
}

function VideoGrid({
  videos,
  platformName,
  mode,
  onPlay,
  onDelete,
  emptyTitle,
  emptyDescription,
  uploadOpen,
}: {
  videos: NativeVideo[];
  platformName: string;
  mode: string;
  onPlay: (item: MediaItem) => void;
  onDelete: (video: NativeVideo) => void;
  emptyTitle: string;
  emptyDescription: string;
  uploadOpen: (open: boolean) => void;
}) {
  if (videos.length === 0) {
    return (
      <Empty>
        <EmptyMedia><Upload className="size-6" /></EmptyMedia>
        <EmptyHeader>
          <EmptyTitle>{emptyTitle}</EmptyTitle>
          <EmptyDescription>{emptyDescription}</EmptyDescription>
        </EmptyHeader>
        <Button onClick={() => uploadOpen(true)} className="gap-1.5">
          <Upload className="size-4" />
          Upload a video
        </Button>
      </Empty>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {videos.map((video) => (
        <div key={video.id} className="relative">
          <SharedVideoCard item={toMediaItem(video)} onPlay={onPlay} />
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 size-6 bg-background/80 text-destructive hover:text-destructive backdrop-blur-sm"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(video);
            }}
            aria-label="Delete video"
            title="Delete video"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ))}
    </div>
  );
}


function PlaylistSection({
  playlists, collections, videos, platformName, newPlaylistName,
  onNewPlaylistNameChange, newPlaylistCollectionId, onNewPlaylistCollectionChange,
  onCreatePlaylist, onPlaylistCollectionChange, onPlay,
}: {
  playlists: ReturnType<typeof listPlaylists>;
  collections: ReturnType<typeof listCollections>;
  videos: NativeVideo[];
  platformName: string;
  newPlaylistName: string;
  onNewPlaylistNameChange: (value: string) => void;
  newPlaylistCollectionId: string;
  onNewPlaylistCollectionChange: (value: string) => void;
  onCreatePlaylist: () => void;
  onPlaylistCollectionChange: (playlistId: string, collectionId: string) => void;
  onPlay: (item: MediaItem) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card/40 p-4">
        <label className="text-sm font-medium">New playlist</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={newPlaylistName} onChange={(e) => onNewPlaylistNameChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onCreatePlaylist()} placeholder="Playlist name"
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-primary" />
          <select value={newPlaylistCollectionId} onChange={(e) => onNewPlaylistCollectionChange(e.target.value)}
            aria-label="Optional collection for new playlist" className="h-9 rounded-md border border-border bg-background px-3 text-sm">
            <option value="">No collection (standalone)</option>
            {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
          </select>
          <Button type="button" size="sm" onClick={onCreatePlaylist} disabled={!newPlaylistName.trim()} className="gap-1.5">
            <ListVideo className="size-3.5" /> Create playlist
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Playlists are independent by default. Choose a collection only when you want to organize a playlist inside one.</p>
      </div>
      {playlists.length === 0 ? (
        <Empty><EmptyMedia><ListVideo className="size-6" /></EmptyMedia><EmptyHeader>
          <EmptyTitle>No playlists yet</EmptyTitle>
          <EmptyDescription>Create a playlist to organize your {platformName} uploads.</EmptyDescription>
        </EmptyHeader></Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {playlists.map((playlist) => {
            const items = playlist.videoIds.map((id) => videos.find((video) => video.id === id))
              .filter((video): video is NativeVideo => Boolean(video));
            const expanded = expandedId === playlist.id;
            return (
              <div key={playlist.id} className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex flex-wrap items-center gap-2 border-b border-border/70 px-3 py-2">
                  <button type="button" onClick={() => setExpandedId(expanded ? null : playlist.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-md py-1 text-left hover:bg-accent" aria-expanded={expanded}>
                    <ListVideo className={`size-4 shrink-0 text-muted-foreground ${expanded ? "rotate-90 text-primary" : ""}`} />
                    <span className="truncate text-sm font-medium">{playlist.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">· {items.length} videos</span>
                  </button>
                  <select value={playlist.collectionId || ""}
                    onChange={(e) => onPlaylistCollectionChange(playlist.id, e.target.value)}
                    aria-label={`Collection for ${playlist.name}`}
                    className="h-8 max-w-48 rounded-md border border-border bg-background px-2 text-xs">
                    <option value="">No collection</option>
                    {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
                  </select>
                </div>
                {expanded && (items.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-muted-foreground">This playlist has no videos yet.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {items.map((video) => <div key={video.id}><SharedVideoCard item={toMediaItem(video)} onPlay={onPlay} /></div>)}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CollectionSection({
  collections,
  videos,
  platformName,
  mode,
  newCollectionName,
  onNewCollectionNameChange,
  onCreateCollection,
  onPlay,
  onDeleteVideo,
  onDeleteCollection,
  playlists,
}: {
  collections: ReturnType<typeof listCollections>;
  videos: NativeVideo[];
  platformName: string;
  mode: string;
  newCollectionName: string;
  onNewCollectionNameChange: (value: string) => void;
  onCreateCollection: () => void;
  onPlay: (item: MediaItem) => void;
  onDeleteVideo: (video: NativeVideo) => void;
  onDeleteCollection: (collection: ReturnType<typeof listCollections>[0]) => void;
  playlists: ReturnType<typeof listPlaylists>;
}) {
  const name = newCollectionName;
  const setName = onNewCollectionNameChange;
  const create = onCreateCollection;
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card/40 p-4">
        <label className="text-sm font-medium">New collection</label>
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Collection name"
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-primary"
          />
          <Button type="button" size="sm" onClick={create} className="gap-1.5">
            <FolderOpen className="size-3.5" /> Create
          </Button>
        </div>
      </div>

      {collections.length === 0 ? (
        <Empty>
          <EmptyMedia><FolderOpen className="size-6" /></EmptyMedia>
          <EmptyHeader>
            <EmptyTitle>No collections yet</EmptyTitle>
            <EmptyDescription>Create a collection above to organize your {platformName} uploads.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          {collections.map((collection) => {
            const items = videos.filter((v) => collection.videoIds.includes(v.id));
            const isExpanded = expandedId === collection.id;
            return (
              <div key={collection.id} className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex items-center gap-2 border-b border-border bg-card/60 px-4 py-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : collection.id)}
                    className="flex flex-1 items-center gap-2 rounded-md py-1 pl-1 pr-2 text-left hover:bg-accent"
                    aria-label={isExpanded ? "Collapse" : "Expand"}
                  >
                    <FolderOpen className={`size-4 shrink-0 ${isExpanded ? "rotate-90 text-primary" : "text-muted-foreground"}`} />
                    <span className="text-sm font-medium">{collection.name}</span>
                    <span className="text-xs text-muted-foreground">· {items.length} videos</span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0 text-destructive hover:text-destructive"
                    onClick={() => onDeleteCollection(collection)}
                    aria-label="Delete collection"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                {isExpanded ? (
                  <div className="flex flex-col gap-4 p-3">
                    {items.length === 0 ? (
                      <p className="py-3 text-center text-xs text-muted-foreground">No videos were added directly to this collection.</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {items.map((video) => (
                          <div key={video.id} className="relative">
                            <SharedVideoCard item={toMediaItem(video)} onPlay={onPlay} />
                            <Button variant="ghost" size="icon" className="absolute right-2 top-2 size-6 bg-background/80 text-destructive hover:text-destructive backdrop-blur-sm"
                              onClick={(e) => { e.stopPropagation(); onDeleteVideo(video); }} aria-label="Delete video" title="Delete video">
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                    {playlists.filter((playlist) => playlist.collectionId === collection.id).map((playlist) => {
                      const playlistVideos = playlist.videoIds.map((id) => videos.find((video) => video.id === id))
                        .filter((video): video is NativeVideo => Boolean(video));
                      return (
                        <div key={playlist.id} className="rounded-lg border border-border/70 p-3">
                          <div className="mb-3 flex items-center gap-2 text-sm font-medium"><ListVideo className="size-4 text-muted-foreground" />{playlist.name}<span className="text-xs text-muted-foreground">· {playlistVideos.length} videos</span></div>
                          {playlistVideos.length === 0 ? (
                            <p className="py-2 text-center text-xs text-muted-foreground">This playlist has no videos yet.</p>
                          ) : (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                              {playlistVideos.map((video) => <div key={video.id}><SharedVideoCard item={toMediaItem(video)} onPlay={onPlay} /></div>)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}


