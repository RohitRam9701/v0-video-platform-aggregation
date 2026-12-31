"use client";

import { useMemo, useState } from "react";
import { Download, ListPlus, Loader2, Play, Search, ShieldCheck, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeVideoPlayer } from "@/components/native-video-player";
import type { NativeVideo } from "@/lib/native-videos";
import type { AtlasVideoResult } from "@/lib/atlas-evidence";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { getActiveMode } from "@/lib/adult-mode";

type SearchVideo = AtlasVideoResult;

export function MasterPlayerPanel() {
  const { activeProfile } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<SearchVideo[]>([]);
  const [sources, setSources] = useState<Array<{ name: string; state: string; count: number }>>([]);
  const [queue, setQueue] = useState<SearchVideo[]>([]);
  const [item, setItem] = useState<{ video: NativeVideo; url: string } | null>(null);
  const [notice, setNotice] = useState("");

  const masterVideo = useMemo(() => item?.video ?? null, [item]);

  async function searchVideos(event?: React.FormEvent) {
    event?.preventDefault();
    const term = query.trim();
    if (term.length < 2) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/atlas-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: term, country: "IN", mode: mode === "adult" ? "unrestricted" : "normal" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Video search failed.");
      setResults(Array.isArray(data.videos) ? data.videos : []);
      setSources(Array.isArray(data.sources) ? data.sources : []);
      if (!data.videos?.length) setNotice("No video results were returned by the currently configured providers.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Video search failed.");
    } finally {
      setLoading(false);
    }
  }

  async function resolveVideo(video: SearchVideo, action: "play" | "download") {
    setBusyId(video.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/master-player/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: video.url }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No directly playable media source was found.");
      if (data.kind !== "video" || !data.mimeType) {
        throw new Error("This page did not expose a directly playable media stream. Embedded players are not used by Master Player.");
      }
      if (action === "download") {
        const extension = data.mimeType === "video/webm" ? ".webm" : data.mimeType === "video/ogg" ? ".ogv" : data.mimeType === "video/quicktime" ? ".mov" : data.mimeType === "video/x-matroska" ? ".mkv" : ".mp4";
        const params = new URLSearchParams({ url: data.url, filename: (video.title || "omnivid-video") + extension });
        window.location.assign("/api/master-player/download?" + params.toString());
        setNotice("The media download has been handed to your browser.");
        return;
      }
      const native: NativeVideo = {
        id: "master-player:" + video.id,
        ownerProfileId: activeProfile.id,
        mode,
        platformId: "master-player",
        title: video.title,
        description: video.snippet,
        tags: [],
        channel: video.creator || video.platform || "Master Player",
        community: false,
        pricing: "free",
        visibility: "public",
        fileName: (video.title || "master-player-video") + ".mp4",
        fileSize: 0,
        mimeType: data.mimeType,
        uploadedAt: video.publishedAt || new Date().toISOString(),
        durationSeconds: video.durationSeconds,
        views: video.views || 0,
        likes: video.likes || 0,
        liked: false,
        comments: [],
        storageProviderId: "external",
        assetId: video.id,
      };
      setItem({ video: native, url: data.url });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not process this video.");
    } finally {
      setBusyId("");
    }
  }

  function addToQueue(video: SearchVideo) {
    setQueue(current => current.some(entry => entry.url === video.url) ? current : [...current, video]);
    setNotice("Added to playback queue.");
  }

  function playNext() {
    if (!queue.length) return;
    const [next, ...rest] = queue;
    setQueue(rest);
    void resolveVideo(next, "play");
  }

  return (
    <div className="flex h-full flex-col overflow-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-2 py-3 sm:px-3 lg:px-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><Play className="size-5" /></span>
          <div className="min-w-0"><h1 className="text-lg font-semibold">Master Player</h1><p className="text-xs text-muted-foreground">Search videos, play with OmniVid's native player, download accessible media, and build a queue.</p></div>
        </div>

        <form className="flex gap-2" onSubmit={searchVideos}>
          <Input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search videos across configured providers" aria-label="Search videos" />
          <Button type="submit" disabled={query.trim().length < 2 || loading} className="shrink-0">{loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Search</Button>
        </form>

        {error && <p role="alert" className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="rounded-lg border border-border bg-muted/30 p-2 text-xs text-muted-foreground">{notice}</p>}

        {sources.length > 0 && <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground"><span className="mr-1 font-medium">Search sources:</span>{sources.map((source, index) => <span key={source.name + index} className="rounded-md border border-border px-2 py-1">{source.name} · {source.state} · {source.count}</span>)}</div>}

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px]">
          <section className="min-w-0 space-y-2">
            <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Detected videos</h2><span className="text-xs text-muted-foreground">{results.length} results</span></div>
            {results.length === 0 && <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Search to find videos from the enabled video providers and search engines.</div>}
            {results.map(video => <article key={video.id} className="flex gap-3 rounded-xl border border-border bg-card/40 p-2.5">
              {video.thumbnail ? <img src={video.thumbnail} alt="" loading="lazy" className="h-20 w-32 shrink-0 rounded-md bg-muted object-cover" /> : <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded-md bg-muted"><Play className="size-6 text-muted-foreground" /></div>}
              <div className="min-w-0 flex-1">
                <h3 className="line-clamp-2 text-sm font-medium">{video.title}</h3>
                <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{video.creator || video.platform} · {video.discoveredBy.join(", ")}</p>
                {video.snippet && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{video.snippet}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button size="sm" className="h-7" disabled={busyId === video.id} onClick={() => void resolveVideo(video, "play")}>{busyId === video.id ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />} Play</Button>
                  <Button size="sm" variant="outline" className="h-7" disabled={busyId === video.id} onClick={() => void resolveVideo(video, "download")}><Download className="size-3.5" /> Download</Button>
                  <Button size="sm" variant="outline" className="h-7" onClick={() => addToQueue(video)}><ListPlus className="size-3.5" /> Queue</Button>
                </div>
              </div>
            </article>)}
          </section>

          <aside className="h-fit rounded-xl border border-border bg-card/40 p-3">
            <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Playback queue</h2><span className="text-xs text-muted-foreground">{queue.length}</span></div>
            {queue.length === 0 ? <p className="mt-3 text-xs text-muted-foreground">Add detected videos to play them later.</p> : <div className="mt-2 space-y-2">
              {queue.map((video, index) => <div key={video.id} className="flex items-start gap-2 border-b border-border/60 pb-2 last:border-0"><span className="pt-0.5 text-[11px] text-muted-foreground">{index + 1}.</span><button className="min-w-0 flex-1 text-left text-xs hover:underline" onClick={() => { setQueue(current => current.filter(entry => entry.id !== video.id)); void resolveVideo(video, "play"); }}>{video.title}</button><button aria-label={"Remove " + video.title} className="text-muted-foreground hover:text-foreground" onClick={() => setQueue(current => current.filter(entry => entry.id !== video.id))}><X className="size-3.5" /></button></div>)}
              <div className="flex gap-2"><Button size="sm" className="h-7 flex-1" onClick={playNext}><Play className="size-3.5" /> Play next</Button><Button size="sm" variant="ghost" className="h-7" onClick={() => setQueue([])}><Trash2 className="size-3.5" /> Clear</Button></div>
            </div>}
            <div className="mt-4 border-t border-border pt-3"><p className="flex items-center gap-1.5 text-[11px] font-medium"><ShieldCheck className="size-3.5 text-emerald-600" /> Public media only</p><p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Master Player does not use iframe embeds or bypass DRM, paywalls, sign-in requirements, or other access controls. Download is offered only for media streams the page exposes directly.</p></div>
          </aside>
        </div>
      </div>

      {masterVideo && item && <div className="flex min-h-0 flex-col"><div className="flex items-center justify-between border-y border-border bg-background px-3 py-2"><span className="truncate text-xs text-muted-foreground">Now playing: {masterVideo.title}</span><Button size="sm" variant="outline" className="h-7" disabled={!queue.length} onClick={playNext}>Play next in queue</Button></div><NativeVideoPlayer video={masterVideo} sourceUrl={item.url} variant="master" onOpenChange={open => !open && setItem(null)} /></div>}
    </div>
  );
}
