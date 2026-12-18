"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FolderOpen, Plus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AvatarVisual } from "@/components/omnvid/avatar-picker";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { appAlert, appConfirm } from "@/components/omnvid/app-dialog-provider";
import { getActiveMode } from "@/lib/adult-mode";
import { createCommunityChannel, deleteCommunityChannel, getActiveCommunityChannelId, listCommunityChannels, setActiveCommunityChannel, type CommunityChannel } from "@/lib/community-channel";
import { listNativeVideos, deleteNativeVideo, type NativeVideo } from "@/lib/native-videos";
import { NativeVideoPlayer } from "@/components/native-video-player";
import { UploadVideoDialog } from "@/components/omnvid/upload-video-dialog";
import { CommunityChannelManagementPanel } from "@/components/omnvid/community-channel-management-panel";
import { StatusStrip } from "@/components/omnvid/status-strip";
import { VideoGroup, type OrganizerData, type Section, type UploadTarget } from "@/components/omnvid/my-videos-panel";
import type { MediaItem } from "@/lib/aggregator/types";
import type { ChannelMode } from "@/lib/profile-store";

const EMPTY_DATA: OrganizerData = { collections: [], playlists: [] };
function organizerKey(profileId: string, mode: ChannelMode, channelId: string) { return `omnvid.channel-organizer.v1.${profileId}.${mode}.community.${channelId}`; }
function readOrganizer(profileId: string, mode: ChannelMode, channelId: string): OrganizerData {
  try {
    const currentKey = organizerKey(profileId, mode, channelId);
    const legacyKey = `omnvid.channel-organizer.v1.${profileId}.${mode}.community`;
    const legacyData = listCommunityChannels(profileId, mode)[0]?.channelId === channelId ? localStorage.getItem(legacyKey) : null;
    const parsed = JSON.parse(localStorage.getItem(currentKey) || legacyData || "{}");
    return { collections: Array.isArray(parsed.collections) ? parsed.collections : [], playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [] };
  } catch { return EMPTY_DATA; }
}
function writeOrganizer(profileId: string, mode: ChannelMode, channelId: string, data: OrganizerData) {
  localStorage.setItem(organizerKey(profileId, mode, channelId), JSON.stringify(data));
}

export function CommunityVideosPanel() {
  const { activeProfile } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [channels, setChannels] = useState<CommunityChannel[]>([]);
  const [channelVersion, setChannelVersion] = useState(0);
  const totalCommunityChannels = listCommunityChannels(activeProfile.id, "normal").length + listCommunityChannels(activeProfile.id, "adult").length;
  const activeCommunityChannelId = getActiveCommunityChannelId(activeProfile.id, mode);
  const activeChannel = channels.find(channel => channel.channelId === activeCommunityChannelId) ?? channels[0] ?? null;
  const [newChannelName, setNewChannelName] = useState("");
  const [section, setSection] = useState<Section>("long");
  const [data, setData] = useState<OrganizerData>(EMPTY_DATA);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTarget, setUploadTarget] = useState<UploadTarget>({});
  const [playing, setPlaying] = useState<NativeVideo | null>(null);
  const [videoVersion, setVideoVersion] = useState(0);

  const syncChannels = useCallback(() => {
    setChannels(listCommunityChannels(activeProfile.id, mode));
    setChannelVersion(version => version + 1);
  }, [activeProfile.id, mode]);

  useEffect(() => {
    syncChannels();
    const changed = () => syncChannels();
    window.addEventListener("omnvid:community-channel-list-changed", changed);
    window.addEventListener("omnvid:community-channel-changed", changed);
    return () => {
      window.removeEventListener("omnvid:community-channel-list-changed", changed);
      window.removeEventListener("omnvid:community-channel-changed", changed);
    };
  }, [syncChannels]);

  useEffect(() => {
    if (activeChannel) setData(readOrganizer(activeProfile.id, mode, activeChannel.channelId));
    else setData(EMPTY_DATA);
  }, [activeProfile.id, mode, activeChannel?.channelId, channelVersion]);

  const videos = useMemo(() => {
    if (!activeChannel) return [];
    return listNativeVideos(activeProfile.id, mode, true).filter(video => (video.communityChannelId ?? video.channelId) === activeChannel.channelId);
  }, [activeProfile.id, mode, activeChannel?.channelId, videoVersion, channelVersion]);

  const handleCreate = () => {
    if (!newChannelName.trim()) return;
    try {
      createCommunityChannel(activeProfile.id, newChannelName, mode);
      setNewChannelName("");
      syncChannels();
    } catch (error) {
      void appAlert(error instanceof Error ? error.message : "Could not create Community channel.", "Could not create channel");
    }
  };

  const handleDeleteChannel = async (channel: CommunityChannel) => {
    if (channels.length <= 1) return;
    if (!await appConfirm(`Delete the Community channel "${channel.name}"? Its videos will remain stored but will no longer appear in a channel tab.`, "Delete Community channel")) return;
    try {
      deleteCommunityChannel(activeProfile.id, channel.channelId, mode);
      syncChannels();
    } catch (error) {
      void appAlert(error instanceof Error ? error.message : "Could not delete Community channel.", "Could not delete channel");
    }
  };

  const handleDataChange = (next: OrganizerData) => {
    if (!activeChannel) return;
    writeOrganizer(activeProfile.id, mode, activeChannel.channelId, next);
    setData(next);
  };
  const handleUpload = (target?: UploadTarget) => {
    setUploadTarget(target ?? {});
    setUploadOpen(true);
  };
  const handleUploaded = (video: NativeVideo) => {
    if (!activeChannel) return;
    const next: OrganizerData = {
      collections: data.collections.map(collection => collection.id === uploadTarget.collectionId
        ? { ...collection, videoIds: [...new Set([...collection.videoIds, video.id])], videoItems: [...(collection.videoItems ?? []).filter(item => item.id !== video.id), video] }
        : collection),
      playlists: data.playlists.map(playlist => playlist.id === uploadTarget.playlistId
        ? { ...playlist, videoIds: [...new Set([...playlist.videoIds, video.id])], videoItems: [...(playlist.videoItems ?? []).filter(item => item.id !== video.id), video] }
        : playlist),
    };
    if (uploadTarget.collectionId || uploadTarget.playlistId) handleDataChange(next);
    setVideoVersion(value => value + 1);
  };
  const handlePlay = useCallback((item: MediaItem) => {
    const video = videos.find(candidate => candidate.id === item.id);
    if (video) setPlaying(video);
  }, [videos]);
  const handleDelete = async (video: NativeVideo) => {
    if (!await appConfirm(`Delete "${video.title}"? This removes the stored file and cannot be undone.`, "Delete video")) return;
    await deleteNativeVideo(video.id);
    setVideoVersion(value => value + 1);
  };

  return <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
    <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
      <div className="flex items-center gap-2"><FolderOpen className="size-5 text-primary" /><div><h2 className="text-base font-semibold">Community Videos</h2><p className="text-xs text-muted-foreground">{videos.length} videos · community uploads · {mode} mode</p></div></div>
    </div>
    <div className="omnvid-video-scroll h-0 min-h-0 flex-1 overflow-y-auto overscroll-y-contain p-4">
      <section className="mb-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Community channels</h2><p className="text-xs text-muted-foreground">Each tab has its own videos, collections, playlists and membership settings.</p></div><span className="text-xs text-muted-foreground">Free channels: {totalCommunityChannels}/2 per profile</span></div>
        <div role="tablist" aria-label="Community channels" className="flex items-end gap-1 overflow-x-auto border-b border-border">
          {channels.map(channel => <div key={channel.channelId} className="flex shrink-0 items-center gap-1 rounded-t-lg border border-b-0 border-border">
            <button role="tab" aria-selected={activeChannel?.channelId === channel.channelId} onClick={() => { setActiveCommunityChannel(activeProfile.id, channel.channelId, mode); syncChannels(); }} className={activeChannel?.channelId === channel.channelId ? "flex items-center gap-2 rounded-tl-lg bg-card px-3 py-2 text-sm font-semibold text-foreground" : "flex items-center gap-2 rounded-tl-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted"}><span className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-500/10 text-violet-700 dark:text-violet-300">{channel.avatar ? <AvatarVisual value={channel.avatar} className="size-full" /> : <Users className="size-3.5" />}</span><span className="max-w-40 truncate">{channel.name}</span></button>
            <button type="button" aria-label={`Delete ${channel.name}`} title="Delete community channel" disabled={channels.length <= 1} onClick={() => handleDeleteChannel(channel)} className="mr-1 rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-30"><X className="size-3.5" /></button>
          </div>)}
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/40 p-2"><Input value={newChannelName} onChange={event => setNewChannelName(event.target.value)} placeholder="New Community channel name" className="h-9 min-w-0 max-w-sm flex-1" onKeyDown={event => event.key === "Enter" && handleCreate()} /><Button size="sm" onClick={handleCreate} disabled={!newChannelName.trim() || totalCommunityChannels >= 2}><Plus className="mr-1 size-3.5" />Create channel</Button>{totalCommunityChannels >= 2 && <Button size="sm" variant="outline" onClick={() => window.location.assign("/channel-plans?type=community")}>Get more channels</Button>}</div>
        {activeChannel && <>
          <CommunityChannelManagementPanel ownerProfileId={activeProfile.id} channelId={activeChannel.channelId} />
          <StatusStrip audience="community" channelId={activeChannel.channelId} channelName={activeChannel.name} />
        </>}
      </section>
      {activeChannel ? <VideoGroup title={activeChannel.name + " · Community Videos"} description="Videos belonging only to this Community channel." scope="community" videos={videos} section={section} onSectionChange={setSection} data={data} onDataChange={handleDataChange} onPlay={handlePlay} onDelete={handleDelete} onUpload={handleUpload} /> : <p className="py-8 text-center text-sm text-muted-foreground">Create a Community channel to start uploading videos.</p>}
    </div>
    <UploadVideoDialog open={uploadOpen} onOpenChange={setUploadOpen} community={true} communityChannelId={activeChannel?.channelId} onUploaded={handleUploaded} />
    <NativeVideoPlayer video={playing} onOpenChange={open => !open && setPlaying(null)} />
  </div>;
}
