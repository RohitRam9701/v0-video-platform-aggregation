"use client";

import { useMemo, useState } from "react";
import { Globe, Loader2, Play, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VideoPlayer } from "@/components/video-player";
import { NativeVideoPlayer } from "@/components/native-video-player";
import type { NativeVideo } from "@/lib/native-videos";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { getActiveMode } from "@/lib/adult-mode";
import type { MediaItem } from "@/lib/aggregator/types";

export function MasterPlayerPanel() {
  const { activeProfile } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [item, setItem] = useState<MediaItem | null>(null);
  const masterVideo = useMemo<NativeVideo | null>(() => {
    return item ? {
    id: item.id,
    ownerProfileId: activeProfile.id,
    mode,
    platformId: item.platformId,
    title: item.title,
    description: item.description,
    tags: item.tags ?? [],
    channel: "Master Player",
    community: false,
    pricing: "free",
    visibility: "public",
    fileName: `${item.title || "master-player-video"}.mp4`,
    fileSize: 0,
    mimeType: item.directMime || "video/mp4",
    uploadedAt: item.publishedAt || new Date().toISOString(),
    views: 0,
    likes: 0,
    liked: false,
    comments: [],
    storageProviderId: "external",
    assetId: item.id,
  } : null;
  }, [item, activeProfile.id, mode]);

  async function resolve() {
    setError("");
    setLoading(true);
    setItem(null);
    try {
      const response = await fetch("/api/master-player/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not find playable media.");
      const platformId = mode === "adult" ? "spectrum" : "prism";
      setItem({
        id: `master-player:${Date.now()}`,
        platformId,
        title: result.title || new URL(url).hostname,
        creator: new URL(url).hostname,
        url: result.url,
        embedUrl: result.embedUrl,
        directMime: result.mimeType,
        isLive: false,
        kind: "long",
        pricing: "free",
        note: "Resolved from a public website URL.",
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not resolve this website.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full flex-col overflow-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-2 py-2 sm:px-3 lg:px-4 lg:py-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><Play className="size-5" /></span>
          <div><h1 className="text-lg font-semibold">Master Player</h1><p className="text-xs text-muted-foreground">Play publicly accessible videos from supported websites in OmniVid.</p></div>
        </div>
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void resolve(); }}>
          <Input value={url} onChange={(event) => setUrl(event.target.value)} type="url" placeholder="Paste any website or video URL" aria-label="Website URL" />
          <Button type="submit" disabled={!url.trim() || loading} className="shrink-0">{loading ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />} Play</Button>
        </form>
        {error && <p role="alert" className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}
        <div className="rounded-xl border border-border bg-card/40 p-3 sm:p-3.5">
          <div className="flex items-center gap-2 text-sm font-medium"><Globe className="size-4" /> Website detection</div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">OmniVid checks public page metadata and exposed video sources, then opens the detected stream or supported embed in the mode's player. Playback depends on the website allowing public access and embedding. DRM, paywalls, sign-in restrictions, and other access controls are not bypassed.</p>
          <p className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground"><ShieldCheck className="size-3.5 text-emerald-600" /> Private network and local device URLs are blocked.</p>
        </div>
      </div>
      {item?.directMime && masterVideo ? (
        <NativeVideoPlayer video={masterVideo} sourceUrl={item.url} variant="master" onOpenChange={(open) => !open && setItem(null)} />
      ) : (
        <VideoPlayer item={item} onOpenChange={(open) => !open && setItem(null)} />
      )}
    </div>
  );
}
