"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Lock, Users, Video } from "lucide-react";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { listProfiles, listChannels, type ChannelMode } from "@/lib/profile-store";
import { listCommunityChannels } from "@/lib/community-channel";
import { listNativeVideos, type NativeVideo } from "@/lib/native-videos";
import { getChannelAccessHolder } from "@/lib/channel-engagement";
import { ChannelEngagementActions } from "@/components/omnvid/channel-engagement-actions";
import { ProfileSwitcher } from "@/components/omnvid/profile-switcher";
import { NativeVideoPlayer } from "@/components/native-video-player";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AvatarVisual } from "@/components/omnvid/avatar-picker";

type Kind = "personal" | "community";
type Target = { kind: Kind; ownerProfileId: string; channelId: string; mode: ChannelMode };

export function ChannelPreviewPage() {
  const { activeProfile } = useOmnvid();
  const [target, setTarget] = useState<Target | null>(null);
  const [videos, setVideos] = useState<NativeVideo[]>([]);
  const [playing, setPlaying] = useState<NativeVideo | null>(null);
  const [channel, setChannel] = useState<{ name: string; avatar?: string } | null>(null);
  const [ownerName, setOwnerName] = useState("");
  const [error, setError] = useState("");
  const [accessVersion, setAccessVersion] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const kind = params.get("kind");
    const ownerProfileId = params.get("ownerProfileId") ?? "";
    const channelId = params.get("channelId") ?? "";
    const mode = params.get("mode") === "adult" ? "adult" : "normal";
    if ((kind !== "personal" && kind !== "community") || !ownerProfileId || !channelId) {
      setError("This channel link is incomplete.");
      return;
    }
    const next: Target = { kind, ownerProfileId, channelId, mode };
    setTarget(next);
    const owner = listProfiles().find(profile => profile.id === ownerProfileId);
    setOwnerName(owner?.name ?? "Channel creator");
    if (kind === "personal") {
      const found = listChannels(ownerProfileId, mode).find(item => item.id === channelId);
      if (!found) { setError("This Personal channel could not be found in this browser profile."); return; }
      setChannel({ name: found.name, avatar: found.avatar });
      setVideos(listNativeVideos(ownerProfileId, mode, false).filter(video => video.channelId === channelId));
    } else {
      const found = listCommunityChannels(ownerProfileId, mode).find(item => item.channelId === channelId);
      if (!found || found.ownerProfileId !== ownerProfileId) { setError("This Community channel is not available to this owner."); return; }
      setChannel({ name: found.name, avatar: found.avatar });
      setVideos(listNativeVideos(ownerProfileId, mode, true).filter(video => (video.communityChannelId ?? video.channelId) === channelId));
    }
  }, [activeProfile]);

  const isOwner = Boolean(target && target.ownerProfileId === activeProfile.id);
  const holder = target && !isOwner ? getChannelAccessHolder(activeProfile.id, target.channelId, target.kind) : undefined;
  const visibleVideos = useMemo(() => videos.filter(video => isOwner || video.visibility === "public" || Boolean(holder)), [videos, isOwner, holder, accessVersion]);
  const canPlay = (video: NativeVideo) => isOwner || (video.pricing !== "paid" && (video.visibility === "public" || Boolean(holder))) || holder?.tier === "paid";
  const title = target?.kind === "personal" ? "Personal channel" : "Community channel";

  useEffect(() => { const changed = () => setAccessVersion(value => value + 1); window.addEventListener("omnvid:channel-engagement-changed", changed); return () => window.removeEventListener("omnvid:channel-engagement-changed", changed); }, []);

  if (error) return <main className="mx-auto flex max-w-3xl flex-col gap-3 p-6"><p className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => window.history.back()}><ArrowLeft className="mr-2 size-4" />Go back</Button></main>;
  if (!target || !channel) return <main className="p-6 text-sm text-muted-foreground">Loading channel…</main>;

  return <main className="mx-auto flex h-full max-w-5xl flex-col gap-5 overflow-y-auto p-4 md:p-6">
    <div className="flex items-center justify-between gap-3"><Button variant="ghost" size="sm" onClick={() => window.history.back()}><ArrowLeft className="mr-2 size-4" />Back</Button><ProfileSwitcher /></div>
    <section className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5">
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">{channel.avatar ? <AvatarVisual value={channel.avatar} className="size-full" /> : <Users className="size-7 text-muted-foreground" />}</div>
      <div className="min-w-0 flex-1"><div className="mb-1 flex flex-wrap items-center gap-2"><h1 className="text-xl font-semibold">{channel.name}</h1><Badge variant="outline">{title}</Badge></div><p className="text-sm text-muted-foreground">By {ownerName} · {visibleVideos.length} videos</p></div>
      {isOwner && <Badge variant="secondary">Your channel</Badge>}
    </section>
    {!isOwner && <ChannelEngagementActions profileId={activeProfile.id} channelId={target.channelId} kind={target.kind} />}
    {isOwner && <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">Switch to another local profile to preview the viewer experience. Local profile activity is stored in this browser only.</p>}
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2"><Video className="size-4 text-primary" /><h2 className="text-base font-semibold">Videos</h2></div>
      {visibleVideos.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visibleVideos.map(video => {
        const playable = canPlay(video);
        return <article key={video.id} className="overflow-hidden rounded-lg border border-border bg-card">
          <button type="button" disabled={!playable} onClick={() => setPlaying(video)} className="block w-full text-left disabled:cursor-not-allowed">
            <div className="flex aspect-video items-center justify-center bg-muted">{playable ? <Video className="size-8 text-muted-foreground" /> : <Lock className="size-8 text-muted-foreground" />}</div>
            <div className="p-3"><p className="line-clamp-2 text-sm font-medium">{video.title}</p><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{playable ? video.description || " " : "This video requires an active paid subscription or membership."}</p><div className="mt-2 flex flex-wrap gap-1"><Badge variant="outline">{video.visibility === "public" ? "Public" : "Private"}</Badge><Badge variant="outline">{video.pricing === "paid" ? "Paid" : "Free"}</Badge>{!playable && <Badge variant="secondary">Locked</Badge>}</div></div>
          </button>
        </article>;
      })}</div> : <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{videos.length ? "No videos are available to this viewer. Follow the channel, then activate a free or paid access tier if enabled." : "This channel has no videos yet."}</p>}
    </section>
    <NativeVideoPlayer video={playing} onOpenChange={open => !open && setPlaying(null)} />
  </main>;
}
