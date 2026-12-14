"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Badge as BadgeIcon,
  Cloud,
  FolderOpen,
  Loader2,
  Trash2,
  Upload,
  Users,
  Crown,
  Video as VideoIcon,
  ListVideo,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { UploadVideoDialog } from "@/components/omnvid/upload-video-dialog";
import { StorageDialog } from "@/components/omnvid/storage-dialog";
import { NativeVideoPlayer } from "@/components/native-video-player";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  deleteNativeVideo,
  formatTimecode,
  listNativeVideos,
  videoKind,
  type NativeVideo,
} from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";
import { getProvider } from "@/lib/native-storage/registry";
import { formatAgo, formatCount } from "@/lib/media";
import {
  createCollection,
  createPlaylist,
  deleteCollection,
  deletePlaylist,
  listCollections,
  listPlaylists,
  joinMembership,
  leaveMembership,
  listChannelMemberships,
  getMembership,
  type Playlist,
  type MembershipTier,
} from "@/lib/library";

type Section = "long" | "short" | "playlist" | "collection";

export function MyVideosPanel() {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const platformName = mode === "adult" ? "Spectrum" : "Prism";
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const [playing, setPlaying] = useState<NativeVideo | null>(null);
  const [section, setSection] = useState<Section>("long");
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [collections, setCollections] = useState<ReturnType<typeof listCollections>>([]);
  const [newCollectionName, setNewCollectionName] = useState("");


  const videos = useMemo(
    () => listNativeVideos(activeProfile.id, mode),
    [activeProfile.id, mode, loading],
  );

  useEffect(() => {
    setLoading(true);
    const handler = () => {
      refresh();
      setLoading(false);
    };
    window.addEventListener("omnvid:native-videos-changed", handler);
    window.addEventListener("omnvid:profile-changed", handler);
    setPlaylists(listPlaylists(activeProfile.id, mode));
    setCollections(listCollections(activeProfile.id, mode));
    // Initial load.
    setLoading(false);
    return () => {
      window.removeEventListener("omnvid:native-videos-changed", handler);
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



  const handleCreatePlaylist = () => {
    if (!newPlaylistName.trim()) return;
    createPlaylist(activeProfile.id, newPlaylistName.trim(), mode);
    setPlaylists(listPlaylists(activeProfile.id, mode));
    setNewPlaylistName("");
  };

  const handleDeletePlaylist = (playlist: Playlist) => {
    if (!confirm(`Delete playlist "${playlist.name}"?`)) return;
    deletePlaylist(activeProfile.id, playlist.id, mode);
    setPlaylists(listPlaylists(activeProfile.id, mode));
  };

  const handleCreateCollection = () => {
    if (!newCollectionName.trim()) return;
    createCollection(activeProfile.id, newCollectionName.trim(), mode);
    setCollections(listCollections(activeProfile.id, mode));
    setNewCollectionName("");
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
    <div className="flex flex-1 flex-col overflow-hidden">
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
        <SectionButton active={section === "playlist"} onClick={() => setSection("playlist")} icon={<ListVideo className="size-3.5" />} label="Playlist" count={playlists.length} />
        <SectionButton active={section === "collection"} onClick={() => setSection("collection")} icon={<FolderOpen className="size-3.5" />} label="Collection" count={collections.length} />
      </div>

      <div className="flex-1 overflow-auto p-4">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : section === "long" ? (
          <VideoGrid videos={longVideos} platformName={platformName} mode={mode} onPlay={setPlaying} onDelete={handleDelete} emptyTitle="No long videos yet" emptyDescription={`Upload a video longer than the short-video threshold to list it under ${platformName} Long videos.`} uploadOpen={setUploadOpen} />
        ) : section === "short" ? (
          <VideoGrid videos={shortVideos} platformName={platformName} mode={mode} onPlay={setPlaying} onDelete={handleDelete} emptyTitle="No short videos yet" emptyDescription={`Upload a short video (up to the short-video threshold) to list it under ${platformName} Short videos.`} uploadOpen={setUploadOpen} />
        ) : section === "collection" ? (
          <CollectionSection
            collections={collections}
            videos={videos}
            platformName={platformName}
            mode={mode}
            newCollectionName={newCollectionName}
            onNewCollectionNameChange={setNewCollectionName}
            onCreateCollection={handleCreateCollection}
            onPlay={setPlaying}
            onDeleteVideo={handleDelete}
            onDeleteCollection={handleDeleteCollection}
          />
        ) : (
          <PlaylistSection
            playlists={playlists}
            videos={videos}
            platformName={platformName}
            mode={mode}
            newPlaylistName={newPlaylistName}
            onNewPlaylistNameChange={setNewPlaylistName}
            onCreatePlaylist={handleCreatePlaylist}
            onPlay={setPlaying}
            onDeleteVideo={handleDelete}
            onDeletePlaylist={handleDeletePlaylist}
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
                <VideoCard key={video.id} video={video} platformName={platformName} mode={mode} onPlay={setPlaying} onDelete={handleDelete} />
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
  onPlay: (video: NativeVideo) => void;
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
        <VideoCard key={video.id} video={video} platformName={platformName} mode={mode} onPlay={onPlay} onDelete={onDelete} />
      ))}
    </div>
  );
}

function VideoCard({
  video,
  platformName,
  mode,
  onPlay,
  onDelete,
}: {
  video: NativeVideo;
  platformName: string;
  mode: string;
  onPlay: (video: NativeVideo) => void;
  onDelete: (video: NativeVideo) => void;
}) {
  const kind = videoKind(video.durationSeconds);
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40">
      <button
        type="button"
        onClick={() => onPlay(video)}
        className="relative block aspect-video w-full overflow-hidden bg-muted text-left"
        aria-label={`Play ${video.title}`}
      >
        <span
          className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-white/70"
          style={{ color: mode === "adult" ? "#E11D48" : "#7C3AED" }}
        >
          {platformName.slice(0, 2).toUpperCase()}
        </span>
        <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
          <span className="flex size-12 items-center justify-center rounded-full bg-black/60 text-white">
            <Upload className="size-5" />
          </span>
        </span>
        <Badge className="absolute left-2 top-2 border-0 text-[10px] font-bold text-white" style={{ backgroundColor: mode === "adult" ? "#E11D48" : "#7C3AED" }}>
          {platformName}
        </Badge>
        {(() => {
          const prov = getProvider(video.storageProviderId);
          return prov && prov.id !== "local" ? (
            <span className="absolute right-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-medium text-white">
              {prov.displayName}
            </span>
          ) : null;
        })()}
        {video.durationSeconds ? (
          <span className="absolute bottom-2 right-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[11px] font-medium">
            {formatTimecode(video.durationSeconds)}
          </span>
        ) : null}
      </button>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="line-clamp-2 text-sm font-medium leading-snug">{video.title}</h3>
        <p className="truncate text-xs text-muted-foreground">{video.channel}</p>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span>{formatCount(video.views)} views</span>
          <span aria-hidden="true">·</span>
          <span>{formatAgo(video.uploadedAt)}</span>
          <Badge variant="outline" className="ml-auto text-[10px]">{kind === "short" ? "Short" : "Long"}</Badge>
        </div>
        <div className="mt-auto flex justify-end pt-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-destructive hover:text-destructive"
            onClick={() => onDelete(video)}
            aria-label="Delete video"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>
    </article>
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
}: {
  collections: ReturnType<typeof listCollections>;
  videos: NativeVideo[];
  platformName: string;
  mode: string;
  newCollectionName: string;
  onNewCollectionNameChange: (value: string) => void;
  onCreateCollection: () => void;
  onPlay: (video: NativeVideo) => void;
  onDeleteVideo: (video: NativeVideo) => void;
  onDeleteCollection: (collection: ReturnType<typeof listCollections>[0]) => void;
}) {
  const name = newCollectionName;
  const setName = onNewCollectionNameChange;
  const create = onCreateCollection;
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
            return (
              <div key={collection.id} className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex items-center justify-between gap-2 border-b border-border bg-card/60 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <FolderOpen className="size-4 text-primary" />
                    <span className="text-sm font-medium">{collection.name}</span>
                    <span className="text-xs text-muted-foreground">· {items.length} videos</span>
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="size-7 text-destructive hover:text-destructive" onClick={() => onDeleteCollection(collection)} aria-label="Delete collection">
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                {items.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                    This collection has no videos yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {items.map((video) => (
                      <VideoCard key={video.id} video={video} platformName={platformName} mode={mode} onPlay={onPlay} onDelete={onDeleteVideo} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PlaylistSection({
  playlists,
  videos,
  platformName,
  mode,
  newPlaylistName,
  onNewPlaylistNameChange,
  onCreatePlaylist,
  onPlay,
  onDeleteVideo,
  onDeletePlaylist,
}: {
  playlists: Playlist[];
  videos: NativeVideo[];
  platformName: string;
  mode: string;
  newPlaylistName: string;
  onNewPlaylistNameChange: (value: string) => void;
  onCreatePlaylist: () => void;
  onPlay: (video: NativeVideo) => void;
  onDeleteVideo: (video: NativeVideo) => void;
  onDeletePlaylist: (playlist: Playlist) => void;
}) {
  const name = newPlaylistName;
  const setName = onNewPlaylistNameChange;
  const create = onCreatePlaylist;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card/40 p-4">
        <label className="text-sm font-medium">New playlist</label>
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Playlist name"
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-primary"
          />
          <Button size="sm" onClick={create} className="gap-1.5">
            <ListVideo className="size-3.5" /> Create
          </Button>
        </div>
      </div>

      {playlists.length === 0 ? (
        <Empty>
          <EmptyMedia><ListVideo className="size-6" /></EmptyMedia>
          <EmptyHeader>
            <EmptyTitle>No playlists yet</EmptyTitle>
            <EmptyDescription>Create a playlist above to organize your {platformName} uploads.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          {playlists.map((playlist) => {
            const items = videos.filter((v) => playlist.videoIds.includes(v.id));
            return (
              <div key={playlist.id} className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex items-center justify-between gap-2 border-b border-border bg-card/60 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <ListVideo className="size-4 text-primary" />
                    <span className="text-sm font-medium">{playlist.name}</span>
                    <span className="text-xs text-muted-foreground">· {items.length} videos</span>
                  </div>
                  <Button variant="ghost" size="icon" className="size-7 text-destructive hover:text-destructive" onClick={() => onDeletePlaylist(playlist)} aria-label="Delete playlist">
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                {items.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                    This playlist has no videos yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {items.map((video) => (
                      <VideoCard key={video.id} video={video} platformName={platformName} mode={mode} onPlay={onPlay} onDelete={onDeleteVideo} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
