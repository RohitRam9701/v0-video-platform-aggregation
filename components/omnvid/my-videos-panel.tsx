"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Cloud, FolderOpen, ListVideo, Loader2, Trash2, Upload, Video as VideoIcon, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { UploadVideoDialog } from "@/components/omnvid/upload-video-dialog";
import { ChannelManagementPanel } from "@/components/omnvid/channel-management-panel";
import { ChannelNameDialog } from "@/components/omnvid/channel-name-dialog";
import { StorageDialog } from "@/components/omnvid/storage-dialog";
import { NativeVideoPlayer } from "@/components/native-video-player";
import { VideoCard as SharedVideoCard } from "@/components/video-card";
import type { MediaItem } from "@/lib/aggregator/types";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { deleteNativeVideo, listNativeVideos, updateNativeVideoVisibility, videoKind, type NativeVideo, type NativeVideoVisibility } from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";
import { getActiveChannel } from "@/lib/profile-store";
import { getCommunityChannel, type CommunityChannel } from "@/lib/community-channel";

type Section = "long" | "short" | "collection" | "playlist";
type Scope = "personal" | "community";
type VideoCollection = { id: string; name: string; visibility?: NativeVideoVisibility; videoIds: string[]; videoItems?: NativeVideo[]; createdAt: string };
type VideoPlaylist = { id: string; name: string; collectionId: string; visibility?: NativeVideoVisibility; videoIds: string[]; videoItems?: NativeVideo[]; createdAt: string };
type OrganizerData = { collections: VideoCollection[]; playlists: VideoPlaylist[] };
type UploadTarget = { collectionId?: string; playlistId?: string };
const EMPTY_ORGANIZER: OrganizerData = { collections: [], playlists: [] };

function organizerKey(profileId: string, mode: string, scope: Scope) {
  return `omnvid.channel-organizer.v1.${profileId}.${mode}.${scope}`;
}
function readOrganizer(profileId: string, mode: string, scope: Scope): OrganizerData {
  if (typeof window === "undefined") return EMPTY_ORGANIZER;
  try {
    const parsed = JSON.parse(localStorage.getItem(organizerKey(profileId, mode, scope)) || "{}");
    return {
      collections: Array.isArray(parsed.collections) ? parsed.collections : [],
      playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
    };
  } catch { return EMPTY_ORGANIZER; }
}
function writeOrganizer(profileId: string, mode: string, scope: Scope, data: OrganizerData) {
  localStorage.setItem(organizerKey(profileId, mode, scope), JSON.stringify(data));
}

export function MyVideosPanel() {
  const { activeProfile, refresh } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const platformName = mode === "adult" ? "Spectrum" : "Prism";
  const activeChannel = getActiveChannel(activeProfile.id, mode);
  const [loading, setLoading] = useState(true);
  const [personalUploadOpen, setPersonalUploadOpen] = useState(false);
  const [communityUploadOpen, setCommunityUploadOpen] = useState(false);
  const [personalUploadTarget, setPersonalUploadTarget] = useState<UploadTarget>({});
  const [communityUploadTarget, setCommunityUploadTarget] = useState<UploadTarget>({});
  const [storageOpen, setStorageOpen] = useState(false);
  const [channelsOpen, setChannelsOpen] = useState(false);
  const [playing, setPlaying] = useState<NativeVideo | null>(null);
  const [personalSection, setPersonalSection] = useState<Section>("long");
  const [communitySection, setCommunitySection] = useState<Section>("long");
  const [personalData, setPersonalData] = useState<OrganizerData>(EMPTY_ORGANIZER);
  const [communityData, setCommunityData] = useState<OrganizerData>(EMPTY_ORGANIZER);
  const [videoVersion, setVideoVersion] = useState(0);
  const [communityIdentity, setCommunityIdentity] = useState<CommunityChannel | null>(null);

  useEffect(() => {
    if (!activeChannel) return;
    const loadCommunityIdentity = () => setCommunityIdentity(getCommunityChannel(activeProfile.id, activeChannel.id, `${activeChannel.name} Community`, activeChannel.avatar));
    loadCommunityIdentity();
    window.addEventListener("omnvid:community-channel-changed", loadCommunityIdentity);
    return () => window.removeEventListener("omnvid:community-channel-changed", loadCommunityIdentity);
  }, [activeProfile.id, activeChannel?.id, activeChannel?.name, activeChannel?.avatar]);

  const videos = useMemo(() => listNativeVideos(activeProfile.id, mode), [activeProfile.id, mode, loading, videoVersion]);
  const personalVideos = useMemo(() => videos.filter(v => !v.community), [videos]);
  const communityVideos = useMemo(() => videos.filter(v => v.community), [videos]);
  const handlePlay = useCallback((item: MediaItem) => {
    const video = videos.find(v => v.id === item.id);
    if (video) setPlaying(video);
  }, [videos]);

  const reloadOrganizers = useCallback(() => {
    setPersonalData(readOrganizer(activeProfile.id, mode, "personal"));
    setCommunityData(readOrganizer(activeProfile.id, mode, "community"));
  }, [activeProfile.id, mode]);

  useEffect(() => {
    setLoading(true);
    reloadOrganizers();
    const handler = () => { refresh(); reloadOrganizers(); setLoading(false); };
    window.addEventListener("omnvid:native-videos-changed", handler);
    window.addEventListener("omnvid:profile-changed", handler);
    setLoading(false);
    return () => {
      window.removeEventListener("omnvid:native-videos-changed", handler);
      window.removeEventListener("omnvid:profile-changed", handler);
    };
  }, [reloadOrganizers, refresh]);

  const persist = (scope: Scope, data: OrganizerData) => {
    writeOrganizer(activeProfile.id, mode, scope, data);
    if (scope === "personal") setPersonalData(data);
    else setCommunityData(data);
  };
  const handleUploaded = (scope: Scope, video: NativeVideo, target: UploadTarget) => {
    const current = readOrganizer(activeProfile.id, mode, scope);
    const next: OrganizerData = {
      collections: current.collections.map(collection => collection.id === target.collectionId
        ? { ...collection, videoIds: [...new Set([...collection.videoIds, video.id])], videoItems: [...(collection.videoItems ?? []).filter(item => item.id !== video.id), video] }
        : collection),
      playlists: current.playlists.map(playlist => playlist.id === target.playlistId
        ? { ...playlist, videoIds: [...new Set([...playlist.videoIds, video.id])], videoItems: [...(playlist.videoItems ?? []).filter(item => item.id !== video.id), video] }
        : playlist),
    };
    if (target.collectionId || target.playlistId) persist(scope, next);
    setVideoVersion(version => version + 1);
  };
  const handleDelete = async (video: NativeVideo) => {
    if (!confirm(`Delete "${video.title}"? This removes the stored file and cannot be undone.`)) return;
    await deleteNativeVideo(video.id);
    refresh();
    setVideoVersion(v => v + 1);
  };



  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <FolderOpen className="size-5 text-primary" />
          <div className="flex flex-col">
            <h2 className="text-base font-semibold text-foreground">{platformName}</h2>
            <p className="text-xs text-muted-foreground">{videos.length} videos · channel uploads · {mode} mode</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setStorageOpen(true)} className="gap-1.5"><Cloud className="size-3.5" />Storage</Button>

        </div>
      </div>

      {/* One continuous scroll area contains both independent channel sections and the content below them. */}
      <div className="omnvid-video-scroll h-0 min-h-0 flex-1 overflow-y-scroll overscroll-y-contain p-4">
        {loading ? <div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div> : (
          <>
            <section className="mb-6 flex flex-col gap-3 rounded-xl border border-border bg-card/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Channel management</h2>
                  <p className="text-xs text-muted-foreground">Create and switch between personal channels, and manage channel identity, subscriptions, community access and roles.</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setChannelsOpen(true)}><Radio className="mr-1 size-3.5" />Manage personal channels</Button>
              </div>
              {activeChannel && <ChannelManagementPanel ownerProfileId={activeProfile.id} channelId={activeChannel.id} defaultChannelName={activeChannel.name} />}
            </section>
            <VideoGroup
              title="Personal Videos" description="Videos uploaded to your personal channel."
              scope="personal" videos={personalVideos} section={personalSection} onSectionChange={setPersonalSection}
              data={personalData} onDataChange={data => persist("personal", data)}
              onPlay={handlePlay} onDelete={handleDelete} onUpload={target => { setPersonalUploadTarget(target ?? {}); setPersonalUploadOpen(true); }}
            />
            <div className="my-8 border-t border-border" />
            <VideoGroup
              title="Community Videos" description="Videos uploaded to your Community channel."
              scope="community" videos={communityVideos} section={communitySection} onSectionChange={setCommunitySection}
              data={communityData} onDataChange={data => persist("community", data)}
              onPlay={handlePlay} onDelete={handleDelete} communityIdentity={communityIdentity} onUpload={target => { setCommunityUploadTarget(target ?? {}); setCommunityUploadOpen(true); }}
            />
          </>
        )}
      </div>
      <ChannelNameDialog open={channelsOpen} onOpenChange={setChannelsOpen} />
      <UploadVideoDialog open={personalUploadOpen} onOpenChange={setPersonalUploadOpen} community={false} onUploaded={video => handleUploaded("personal", video, personalUploadTarget)} />
      <UploadVideoDialog open={communityUploadOpen} onOpenChange={setCommunityUploadOpen} community={true} onUploaded={video => handleUploaded("community", video, communityUploadTarget)} />
      <StorageDialog open={storageOpen} onOpenChange={setStorageOpen} />
      <NativeVideoPlayer video={playing} onOpenChange={open => !open && setPlaying(null)} />
    </div>
  );
}

function VideoGroup({
  title, description, scope, videos, section, onSectionChange, data, onDataChange,
  onPlay, onDelete, onUpload, communityIdentity,
}: {
  title: string; description: string; scope: Scope; videos: NativeVideo[]; section: Section;
  onSectionChange: (section: Section) => void; data: OrganizerData; onDataChange: (data: OrganizerData) => void;
  onPlay: (item: MediaItem) => void; onDelete: (video: NativeVideo) => void;
  onUpload: (target?: UploadTarget) => void; communityIdentity?: CommunityChannel | null;
}) {
  const longVideos = videos.filter(v => videoKind(v.durationSeconds) === "long");
  const shortVideos = videos.filter(v => videoKind(v.durationSeconds) === "short");
  const [collectionName, setCollectionName] = useState("");
  const [playlistName, setPlaylistName] = useState("");
  const [newPlaylistCollection, setNewPlaylistCollection] = useState("");
  const [expandedCollection, setExpandedCollection] = useState<string | null>(null);
  const [expandedPlaylist, setExpandedPlaylist] = useState<string | null>(null);

  const createCollection = () => {
    const name = collectionName.trim();
    if (!name) return;
    onDataChange({ ...data, collections: [...data.collections, { id: crypto.randomUUID(), name, visibility: "private", videoIds: [], createdAt: new Date().toISOString() }] });
    setCollectionName("");
  };
  const createPlaylist = () => {
    const name = playlistName.trim();
    if (!name) return;
    onDataChange({ ...data, playlists: [...data.playlists, { id: crypto.randomUUID(), name, collectionId: newPlaylistCollection, visibility: "private", videoIds: [], createdAt: new Date().toISOString() }] });
    setPlaylistName("");
    setNewPlaylistCollection("");
  };
  const updateCollectionVideos = (id: string, videoId: string, add: boolean) => {
    const selected = videos.find(video => video.id === videoId);
    onDataChange({ ...data, collections: data.collections.map(c => {
      if (c.id !== id) return c;
      const videoIds = add ? [...new Set([...c.videoIds, videoId])] : c.videoIds.filter(x => x !== videoId);
      const videoItems = add && selected
        ? [...(c.videoItems ?? []).filter(video => video.id !== videoId), selected]
        : (c.videoItems ?? []).filter(video => video.id !== videoId);
      return { ...c, videoIds, videoItems };
    }) });
  };
  const updatePlaylistVideos = (id: string, videoId: string, add: boolean) => {
    const selected = videos.find(video => video.id === videoId);
    onDataChange({ ...data, playlists: data.playlists.map(p => {
      if (p.id !== id) return p;
      const videoIds = add ? [...new Set([...p.videoIds, videoId])] : p.videoIds.filter(x => x !== videoId);
      const videoItems = add && selected
        ? [...(p.videoItems ?? []).filter(video => video.id !== videoId), selected]
        : (p.videoItems ?? []).filter(video => video.id !== videoId);
      return { ...p, videoIds, videoItems };
    }) });
  };
  const renderVideos = (items: NativeVideo[]) => items.length === 0 ? (
    <Empty><EmptyMedia><VideoIcon className="size-6" /></EmptyMedia><EmptyHeader><EmptyTitle>No videos here yet</EmptyTitle><EmptyDescription>Upload a video to your {scope === "personal" ? "personal" : "community"} channel to see it here.</EmptyDescription></EmptyHeader></Empty>
  ) : (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map(video => <div key={video.id} className="relative"><SharedVideoCard item={toMediaItem(video)} onPlay={onPlay} />
        <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded-md border border-border bg-background/90 px-1.5 py-1"><span className="text-[10px] text-muted-foreground">Video</span><select aria-label={`Visibility for ${video.title}`} value={video.visibility ?? "private"} onChange={event => updateNativeVideoVisibility(video.id, event.target.value as NativeVideoVisibility)} className="bg-transparent text-[10px] font-medium outline-none"><option value="private">Private</option><option value="public">Public</option></select></div>
        <Button variant="ghost" size="icon" className="absolute right-2 top-2 size-6 bg-background/80 text-destructive" onClick={e => { e.stopPropagation(); onDelete(video); }} aria-label="Delete video"><Trash2 className="size-3.5" /></Button>
      </div>)}
    </div>
  );

  return (
    <section className="flex flex-col gap-4" data-video-scope={scope}>
      <div>
        <div className="mb-1 flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{title}</h2>{scope === "community" && <><Badge variant="secondary">Community</Badge>{communityIdentity?.avatar && <img src={communityIdentity.avatar} alt="" className="size-7 rounded-full object-cover" />}{communityIdentity?.name && <span className="text-xs text-muted-foreground">{communityIdentity.name}</span>}</>}<span className="text-xs text-muted-foreground">· {videos.length} videos</span></div>
        <p className="text-xs text-muted-foreground">{description}</p>
      <p className="text-[11px] text-muted-foreground">Private items stay owner-only. Making a collection or playlist public does not make its private videos public. Public cross-account publishing requires a server sharing layer, which is not connected yet.</p>
      </div>
      <div className="flex flex-wrap items-center gap-1 border-b border-border pb-2">
        <SectionButton active={section === "long"} onClick={() => onSectionChange("long")} icon={<VideoIcon className="size-3.5" />} label="Long videos" count={longVideos.length} />
        <SectionButton active={section === "short"} onClick={() => onSectionChange("short")} icon={<VideoIcon className="size-3.5" />} label="Short videos" count={shortVideos.length} />
        <SectionButton active={section === "collection"} onClick={() => onSectionChange("collection")} icon={<FolderOpen className="size-3.5" />} label="Collection" count={data.collections.length} />
        <SectionButton active={section === "playlist"} onClick={() => onSectionChange("playlist")} icon={<ListVideo className="size-3.5" />} label="Playlist" count={data.playlists.length} />
      </div>
      <div className="flex justify-end"><Button size="sm" className="gap-1.5" onClick={() => onUpload()}><Upload className="size-3.5" />Upload video</Button></div>
      {section === "long" ? renderVideos(longVideos) : section === "short" ? renderVideos(shortVideos) : section === "collection" ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-card/40 p-3 sm:flex-row">
            <input value={collectionName} onChange={e => setCollectionName(e.target.value)} placeholder="New collection name" className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm" />
            <Button size="sm" onClick={createCollection} disabled={!collectionName.trim()}><FolderOpen className="mr-1 size-3.5" />Create collection</Button>
          </div>
          {data.collections.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No {scope} collections yet.</p> : data.collections.map(collection => {
            const expanded = expandedCollection === collection.id;
            const currentById = new Map(videos.map(video => [video.id, video]));
            const items = collection.videoIds.map(id => collection.videoItems?.find(video => video.id === id) ?? currentById.get(id)).filter((video): video is NativeVideo => Boolean(video));
            return <div key={collection.id} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex items-center gap-2 px-3 py-2">
                <button className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium" onClick={() => setExpandedCollection(expanded ? null : collection.id)}><FolderOpen className="size-4" />{collection.name}<span className="text-xs text-muted-foreground">· {items.length} videos</span></button>
                <select aria-label={`Visibility for collection ${collection.name}`} value={collection.visibility ?? "private"} onChange={e => onDataChange({ ...data, collections: data.collections.map(item => item.id === collection.id ? { ...item, visibility: e.target.value as NativeVideoVisibility } : item) })} className="h-8 rounded-md border border-border bg-background px-2 text-xs"><option value="private">Private</option><option value="public">Public</option></select>
                <Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={() => onDataChange({ ...data, collections: data.collections.filter(c => c.id !== collection.id), playlists: data.playlists.map(p => p.collectionId === collection.id ? { ...p, collectionId: "" } : p) })}><Trash2 className="size-3.5" /></Button>
              </div>
              {expanded && <div className="border-t border-border p-3">
                <div className="mb-3 flex justify-end"><Button size="sm" variant="outline" onClick={() => onUpload({ collectionId: collection.id })}><Upload className="mr-1 size-3.5" />Upload into this collection</Button></div>
                <select defaultValue="" onChange={e => { if (e.target.value) updateCollectionVideos(collection.id, e.target.value, true); e.target.value = ""; }} className="mb-3 h-9 w-full rounded-md border border-border bg-background px-2 text-sm"><option value="">Add a video to this collection…</option>{videos.filter(v => !collection.videoIds.includes(v.id)).map(v => <option key={v.id} value={v.id}>{v.title}</option>)}</select>
                {renderVideos(items)}
              </div>}
            </div>;
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-card/40 p-3 sm:flex-row">
            <input value={playlistName} onChange={e => setPlaylistName(e.target.value)} placeholder="New playlist name" className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm" />
            <select value={newPlaylistCollection} onChange={e => setNewPlaylistCollection(e.target.value)} className="h-9 rounded-md border border-border bg-background px-2 text-sm"><option value="">Standalone playlist</option>{data.collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <Button size="sm" onClick={createPlaylist} disabled={!playlistName.trim()}><ListVideo className="mr-1 size-3.5" />Create playlist</Button>
          </div>
          {data.playlists.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No {scope} playlists yet.</p> : data.playlists.map(playlist => {
            const expanded = expandedPlaylist === playlist.id;
            const currentById = new Map(videos.map(video => [video.id, video]));
            const items = playlist.videoIds.map(id => playlist.videoItems?.find(video => video.id === id) ?? currentById.get(id)).filter((video): video is NativeVideo => Boolean(video));
            return <div key={playlist.id} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex flex-wrap items-center gap-2 px-3 py-2">
                <button className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium" onClick={() => setExpandedPlaylist(expanded ? null : playlist.id)}><ListVideo className="size-4" />{playlist.name}<span className="text-xs text-muted-foreground">· {items.length} videos</span></button>
                <select aria-label={`Visibility for playlist ${playlist.name}`} value={playlist.visibility ?? "private"} onChange={e => onDataChange({ ...data, playlists: data.playlists.map(item => item.id === playlist.id ? { ...item, visibility: e.target.value as NativeVideoVisibility } : item) })} className="h-8 rounded-md border border-border bg-background px-2 text-xs"><option value="private">Private</option><option value="public">Public</option></select>
                <select value={playlist.collectionId} onChange={e => onDataChange({ ...data, playlists: data.playlists.map(p => p.id === playlist.id ? { ...p, collectionId: e.target.value } : p) })} aria-label="Optional parent collection" className="h-8 max-w-44 rounded-md border border-border bg-background px-2 text-xs"><option value="">Standalone</option>{data.collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={() => onDataChange({ ...data, playlists: data.playlists.filter(p => p.id !== playlist.id) })}><Trash2 className="size-3.5" /></Button>
              </div>
              {expanded && <div className="border-t border-border p-3">
                <div className="mb-3 flex justify-end"><Button size="sm" variant="outline" onClick={() => onUpload({ playlistId: playlist.id })}><Upload className="mr-1 size-3.5" />Upload into this playlist</Button></div>
                <select defaultValue="" onChange={e => { if (e.target.value) updatePlaylistVideos(playlist.id, e.target.value, true); e.target.value = ""; }} className="mb-3 h-9 w-full rounded-md border border-border bg-background px-2 text-sm"><option value="">Add a video to this playlist…</option>{videos.filter(v => !playlist.videoIds.includes(v.id)).map(v => <option key={v.id} value={v.id}>{v.title}</option>)}</select>
                {renderVideos(items)}
              </div>}
            </div>;
          })}
        </div>
      )}
    </section>
  );
}

function SectionButton({ active, onClick, icon, label, count }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; count: number }) {
  return <Button type="button" variant={active ? "default" : "ghost"} size="sm" className="gap-1.5" onClick={onClick}>{icon}{label}<span className={`rounded px-1.5 text-[11px] ${active ? "bg-background/30" : "bg-muted"}`}>{count}</span></Button>;
}
function toMediaItem(video: NativeVideo): MediaItem {
  return { id: video.id, platformId: video.platformId, title: video.title, creator: video.channel, url: `native:${video.id}`, description: video.description, tags: video.tags, durationSeconds: video.durationSeconds, views: video.views, likes: video.likes, isLive: false, kind: videoKind(video.durationSeconds), publishedAt: video.uploadedAt, pricing: video.pricing === "paid" ? "paid" : "free" };
}
