"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Copy, Download, ExternalLink, Film, Play, RefreshCw, Search, ShieldCheck, Trash2, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeVideoPlayer } from "@/components/native-video-player";
import type { NativeVideo } from "@/lib/native-videos";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useDesktopBrowser, type DesktopMediaItem, type MediaStreamDownloadOptions } from "@/hooks/use-desktop-browser";
import { SEARCH_ENGINES } from "@/lib/search-engines";
import { getActiveMode } from "@/lib/adult-mode";

function mediaLabel(kind: DesktopMediaItem["kind"]) {
  const labels = { video: "Video file", audio: "Audio file", hls: "HLS stream", dash: "DASH stream", segment: "Media segment", media: "Media request", player: "Player element" };
  return labels[kind];
}

function mediaExtension(url: string, kind: DesktopMediaItem["kind"]) {
  try {
    const match = new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i);
    if (match) return "." + match[1].toLowerCase();
  } catch { /* use fallback */ }
  return kind === "audio" ? ".m4a" : kind === "hls" ? ".m3u8" : kind === "dash" ? ".mpd" : ".mp4";
}

function resolutionLabel(item: DesktopMediaItem) {
  const variants = item.details?.variants || [];
  const reps = item.details?.representations || [];
  const values = variants.map(v => v.resolution).filter(Boolean).concat(reps.filter(r => r.height).map(r => String(r.height) + "p"));
  return Array.from(new Set(values)).join(", ");
}

export function MasterPlayerPanel() {
  const { activeProfile, country } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const desktop = useDesktopBrowser();
  const engines = SEARCH_ENGINES;
  const [engineId, setEngineId] = useState("google");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [item, setItem] = useState<{ video: NativeVideo; url: string } | null>(null);
  const [downloadTarget, setDownloadTarget] = useState<DesktopMediaItem | null>(null);
  const [downloadMode, setDownloadMode] = useState<"video" | "audio">("video");
  const [downloadFormat, setDownloadFormat] = useState<"mp4" | "mkv" | "webm" | "mp3" | "m4a">("mp4");
  const [qualityChoice, setQualityChoice] = useState("original");
  const [audioChoice, setAudioChoice] = useState("auto");
  const browserRef = useRef<HTMLDivElement>(null);
  const engine = engines.find(entry => entry.id === engineId) || engines[0];

  useEffect(() => {
    if (!desktop.isDesktop || !browserRef.current) return;
    const update = () => {
      const rect = browserRef.current?.getBoundingClientRect();
      if (rect) desktop.setBounds({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(browserRef.current);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [desktop.isDesktop, desktop.setBounds]);

  useEffect(() => () => desktop.close(), [desktop.close]);

  function navigate(event?: React.FormEvent) {
    event?.preventDefault();
    const value = query.trim();
    if (!value) return;
    setError("");
    setNotice("");
    let target = "";
    try {
      const candidate = new URL(value.includes("://") ? value : "https://" + value);
      if (candidate.hostname.includes(".") && !candidate.hostname.includes(" ")) target = candidate.toString();
      else throw new Error("not a URL");
    } catch {
      if (!engine) {
        setError("No search engine is available for the selected region.");
        return;
      }
      target = engine.searchUrl(value, country || "IN");
    }
    if (desktop.isDesktop) {
      desktop.clearDetectedMedia();
      desktop.open(target, activeProfile.id);
    } else {
      window.open(target, "_blank", "noopener,noreferrer");
      setNotice("Opened in your browser. Integrated video detection requires OmniVid desktop.");
    }
  }

  function playDetectedMedia(media: DesktopMediaItem) {
    if (media.kind !== "video" || !media.mimeType.startsWith("video/")) {
      setNotice("This is not a directly playable video file. HLS/DASH manifest playback needs the stream adapter.");
      return;
    }
    let hostname = "detected source";
    try { hostname = new URL(media.url).hostname; } catch { /* keep fallback */ }
    const extension = mediaExtension(media.url, media.kind);
    const video: NativeVideo = {
      id: "master-player-detected:" + encodeURIComponent(media.url).slice(0, 120),
      ownerProfileId: activeProfile.id,
      mode,
      platformId: "master-player",
      title: "Detected video from " + hostname,
      description: "Detected from browser network activity.",
      tags: ["detected", media.kind],
      channel: "Master Player detector",
      community: false,
      pricing: "free",
      visibility: "public",
      fileName: "detected-video" + extension,
      fileSize: 0,
      mimeType: media.mimeType,
      uploadedAt: media.firstSeenAt,
      views: 0,
      likes: 0,
      liked: false,
      comments: [],
      storageProviderId: "external",
      assetId: media.id,
    };
    setItem({ video, url: media.url });
  }

  function downloadDetectedMedia(media: DesktopMediaItem) {
    if (media.kind !== "video" && media.kind !== "audio") {
      setNotice("This is a manifest or segment, not a standalone file. HLS/DASH downloading and muxing are not implemented yet.");
      return;
    }
    const filename = (media.kind === "audio" ? "omnivid-audio" : "omnivid-video") + mediaExtension(media.url, media.kind);
    const params = new URLSearchParams({ url: media.url, filename });
    window.open("/api/master-player/download?" + params.toString(), "_blank", "noopener,noreferrer");
  }

  function openStreamOptions(media: DesktopMediaItem) {
    setDownloadTarget(media);
    setDownloadMode("video");
    setDownloadFormat("mp4");
    setQualityChoice("original");
    const tracks = media.details?.audioTracks || [];
    const preferred = tracks.find(track => track.isDefault) || tracks[0];
    setAudioChoice(preferred?.url || (preferred?.language ? "lang:" + preferred.language : "auto"));
  }

  function startStreamDownload() {
    if (!downloadTarget) return;
    const variants = downloadTarget.details?.variants || [];
    const representations = downloadTarget.details?.representations || [];
    const tracks = downloadTarget.details?.audioTracks || [];
    const variant = variants.find(entry => entry.url === qualityChoice);
    const representation = representations.find(entry => String(entry.height || "original") === qualityChoice);
    const selectedTrack = tracks.find(track => (track.url || (track.language ? "lang:" + track.language : "")) === audioChoice);
    const options: MediaStreamDownloadOptions = {
      manifestUrl: downloadTarget.url,
      variantUrl: downloadMode === "video" ? variant?.url : undefined,
      audioTrackUrl: selectedTrack?.url || undefined,
      audioLanguage: selectedTrack?.language || (audioChoice.startsWith("lang:") ? audioChoice.slice(5) : undefined),
      mediaType: downloadMode,
      format: downloadFormat,
      qualityHeight: downloadMode === "video" && !variant ? (representation?.height || (qualityChoice !== "original" ? Number(qualityChoice) : undefined)) : undefined,
      filename: "omnivid-" + (downloadMode === "audio" ? "audio" : "video"),
      referer: desktop.navState.url,
    };
    desktop.startStreamDownload(options);
    setDownloadTarget(null);
    setNotice("FFmpeg stream processing started. Choose a save location in the desktop dialog.");
  }

  async function copySource(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Media source URL copied.");
    } catch { setError("Clipboard access was unavailable."); }
  }

  const detectedVideos = desktop.detectedMedia.filter(media => ["video", "hls", "dash", "player"].includes(media.kind) && (media.kind !== "player" || media.player?.tag === "video"));
  const detectedAudio = desktop.detectedMedia.filter(media => media.kind === "audio" || (media.kind === "player" && media.player?.tag === "audio"));
  const detectedSegments = desktop.detectedMedia.filter(media => media.kind === "segment");

  return (
    <div className="flex h-full min-h-0 flex-col overflow-auto">
      <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-3 px-2 py-3 sm:px-3 lg:px-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><Film className="size-5" /></span>
          <div className="min-w-0 flex-1"><h1 className="text-lg font-semibold">Master Player</h1><p className="text-xs text-muted-foreground">Browse manually, detect media requests, and play or download accessible sources.</p></div>
          <span className="rounded-md border border-border px-2 py-1 text-[11px] text-muted-foreground">{desktop.isDesktop ? "Desktop detector" : "Browser mode"}</span>
        </div>

        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={navigate}>
          <select value={engineId} onChange={event => setEngineId(event.target.value)} aria-label="Search engine" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-56">
            {engines.map(entry => <option key={entry.id} value={entry.id}>{entry.name} · {entry.kind || "web"}</option>)}
          </select>
          <div className="flex min-w-0 flex-1 gap-2">
            <Input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search or enter a website address" aria-label="Search or enter a website address" />
            <Button type="submit" disabled={!query.trim()} className="shrink-0"><Search className="size-4" /> Go</Button>
          </div>
        </form>
        {error && <p role="alert" className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="rounded-lg border border-border bg-muted/30 p-2 text-xs text-muted-foreground">{notice}</p>}

        <div className="grid min-h-[560px] gap-3 xl:grid-cols-[minmax(0,1fr)_350px]">
          <section className="flex min-h-[420px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card/30">
            <div className="flex items-center gap-1.5 border-b border-border px-2 py-1.5">
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Back" onClick={desktop.back}><ArrowLeft className="size-4" /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Forward" onClick={desktop.forward}><ArrowRight className="size-4" /></Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Reload" onClick={desktop.reload}><RefreshCw className="size-4" /></Button>
              <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{desktop.navState.url || "Choose a search engine and enter a query or website address"}</p>
              {desktop.navState.url && <Button type="button" variant="ghost" size="icon-sm" aria-label="Open current website externally" onClick={() => window.open(desktop.navState.url, "_blank", "noopener,noreferrer")}><ExternalLink className="size-4" /></Button>}
            </div>
            <div ref={browserRef} className="relative min-h-[380px] flex-1 bg-background">
              {desktop.isDesktop ? (!desktop.navState.url && <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground"><Search className="size-8 opacity-40" /><p>Select a search engine, search manually, and browse inside this panel.</p></div>) : <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground"><ExternalLink className="size-8 opacity-40" /><p>Manual browsing opens in your default browser on the web version. Integrated detection requires the OmniVid Electron desktop browser.</p></div>}
            </div>
            <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
              <span>{desktop.navState.loading ? "Loading website…" : desktop.isDesktop ? "Network monitoring active" : "Desktop runtime required for detection"}</span>
              <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={desktop.clearDetectedMedia}><Trash2 className="mr-1 size-3" /> Clear detections</Button>
            </div>
          </section>

          <aside className="flex min-h-0 flex-col gap-3">
            <section className="rounded-xl border border-border bg-card/40 p-3">
              <div className="flex items-center justify-between gap-2"><div><h2 className="text-sm font-semibold">Video detector</h2><p className="text-[11px] text-muted-foreground">{desktop.detectorMessage || (desktop.detectorStatus === "monitoring" ? "Monitoring browser network activity" : desktop.detectorStatus)}</p></div><span className="rounded-md border border-border px-2 py-1 text-[11px]">{desktop.detectedMedia.length} found</span></div>
              <div className="mt-3 space-y-2">
                {detectedVideos.length === 0 && <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">No video streams detected yet. Open a video page and start playback. Some streams appear only after playback begins or quality changes.</p>}
                {detectedVideos.map(media => (
                  <article key={media.id} className="rounded-lg border border-border p-2.5">
                    <div className="flex items-center justify-between gap-2"><span className="text-xs font-medium">{mediaLabel(media.kind)}</span><span className="text-[10px] text-muted-foreground">{media.status}</span></div>
                    <p className="mt-1 break-all text-[11px] text-muted-foreground">{media.url}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">{media.mimeType || "MIME pending"}{resolutionLabel(media) ? " · " + resolutionLabel(media) : ""}{media.httpStatus ? " · HTTP " + media.httpStatus : ""}</p>
                    {media.details?.audioTracks && media.details.audioTracks.length > 0 && <p className="mt-1 text-[10px] text-muted-foreground">Audio tracks: {media.details.audioTracks.map(track => track.language || track.name || "Unlabelled").join(", ")}</p>}
                    {media.player && <p className="mt-1 text-[10px] text-muted-foreground">HTML {media.player.tag} · {media.player.width || "?"}×{media.player.height || "?"} · {media.player.duration ? Math.round(media.player.duration) + "s" : "duration pending"} · {media.player.paused ? "paused" : "playing"}{media.player.tracks.length ? " · tracks: " + media.player.tracks.map(track => track.language || track.label || track.type).join(", ") : ""}</p>}
                    {media.kind === "player" && media.url.startsWith("blob:") && <p className="mt-1 text-[10px] text-amber-600">Temporary blob source. The actual media requests are monitored separately.</p>}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {media.kind === "video" && <Button size="sm" className="h-7" onClick={() => playDetectedMedia(media)}><Play className="size-3.5" /> Play</Button>}
                      {(media.kind === "video" || media.kind === "audio") && <Button size="sm" variant="outline" className="h-7" onClick={() => downloadDetectedMedia(media)}><Download className="size-3.5" /> Download</Button>}
                      {(media.kind === "hls" || media.kind === "dash") && <Button size="sm" variant="outline" className="h-7" disabled={!desktop.isDesktop || !media.details || Boolean(media.details.drmProtected)} onClick={() => openStreamOptions(media)}><Download className="size-3.5" /> Download options</Button>}
                      {(media.kind === "hls" || media.kind === "dash") && media.details?.drmProtected && <span className="self-center text-[10px] text-destructive">DRM protected · download disabled</span>}
                      {(media.kind === "hls" || media.kind === "dash") && !media.details && <span className="self-center text-[10px] text-muted-foreground">Analyzing manifest…</span>}
                      <Button size="sm" variant="ghost" className="h-7" onClick={() => void copySource(media.url)}><Copy className="size-3.5" /> Copy URL</Button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-card/40 p-3">
              <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Audio detector</h2><Volume2 className="size-4 text-muted-foreground" /></div>
              {detectedAudio.length === 0 ? <p className="mt-2 text-xs text-muted-foreground">Separate audio requests and audio player elements will appear here.</p> : <div className="mt-2 space-y-2">{detectedAudio.map(media => <div key={media.id} className="rounded-lg border border-border p-2"><p className="text-[11px] font-medium">{media.kind === "player" ? "HTML audio player" : media.mimeType || "Audio stream"}</p><p className="mt-1 break-all text-[10px] text-muted-foreground">{media.url}</p><div className="mt-1 flex gap-1">{media.kind === "audio" && <Button size="sm" variant="outline" className="h-6" onClick={() => downloadDetectedMedia(media)}><Download className="size-3" /> Download</Button>}<Button size="sm" variant="ghost" className="h-6" onClick={() => void copySource(media.url)}><Copy className="size-3" /> Copy</Button></div></div>)}</div>}
              {detectedSegments.length > 0 && <details className="mt-3 rounded-lg border border-border p-2"><summary className="cursor-pointer text-xs font-medium">Detected media segments ({detectedSegments.length})</summary><div className="mt-2 max-h-40 space-y-1 overflow-auto">{detectedSegments.slice(-30).map(media => <p key={media.id} className="break-all text-[10px] text-muted-foreground">{media.url}</p>)}</div></details>}
            </section>

            {desktop.downloadStatuses.length > 0 && <section className="rounded-xl border border-border bg-card/40 p-3"><h2 className="text-sm font-semibold">Stream downloads</h2><div className="mt-2 space-y-2">{desktop.downloadStatuses.slice().reverse().map(status => <div key={status.id} className="rounded-lg border border-border p-2"><div className="flex items-center justify-between gap-2"><span className="text-[11px] font-medium">{status.status}</span><span className="text-[10px] text-muted-foreground">{status.id}</span></div><p className="mt-1 break-words text-[11px] text-muted-foreground">{status.message}</p></div>)}</div></section>}

            <section className="rounded-xl border border-border bg-card/40 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-medium"><ShieldCheck className="size-3.5 text-emerald-600" /> Detection boundaries</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Detects observable network media requests and parses accessible HLS/DASH manifests. It does not decrypt DRM, bypass access controls, or guarantee that every site exposes extractable media. Manifest detection is implemented separately from full stream downloading and muxing.</p>
            </section>
          </aside>
        </div>
      </div>

      {downloadTarget && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="master-stream-download-title">
        <div className="w-full max-w-lg rounded-xl border border-border bg-background p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-3"><div><h2 id="master-stream-download-title" className="text-base font-semibold">Download stream options</h2><p className="mt-1 text-xs text-muted-foreground">{downloadTarget.kind.toUpperCase()} manifest detected</p></div><Button size="sm" variant="ghost" onClick={() => setDownloadTarget(null)}>Close</Button></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-medium">Download type<select value={downloadMode} onChange={event => { const value = event.target.value as "video" | "audio"; setDownloadMode(value); setDownloadFormat(value === "audio" ? "mp3" : "mp4"); }} className="h-9 rounded-md border border-input bg-background px-2 text-sm"><option value="video">Video</option><option value="audio">Audio only</option></select></label>
            <label className="grid gap-1 text-xs font-medium">Output format<select value={downloadFormat} onChange={event => setDownloadFormat(event.target.value as typeof downloadFormat)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">{(downloadMode === "video" ? ["mp4", "mkv", "webm"] : ["mp3", "m4a"]).map(format => <option key={format} value={format}>{format.toUpperCase()}</option>)}</select></label>
            {downloadMode === "video" && <label className="grid gap-1 text-xs font-medium">Video quality<select value={qualityChoice} onChange={event => setQualityChoice(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm"><option value="original">Best available / source default</option>{(downloadTarget.details?.variants || []).map((variant, index) => <option key={variant.url} value={variant.url}>{variant.resolution || "Variant " + (index + 1)}{variant.bandwidth ? " · " + Math.round(variant.bandwidth / 1000) + " kbps" : ""}</option>)}{(downloadTarget.details?.representations || []).filter(rep => rep.height).map(rep => <option key={rep.id || String(rep.height)} value={String(rep.height)}>{rep.height}p{rep.bandwidth ? " · " + Math.round(rep.bandwidth / 1000) + " kbps" : ""}</option>)}</select></label>}
            <label className="grid gap-1 text-xs font-medium">Audio language / track<select value={audioChoice} onChange={event => setAudioChoice(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm"><option value="auto">Default audio track</option>{(downloadTarget.details?.audioTracks || []).map((track, index) => <option key={(track.url || track.language || "track") + index} value={track.url || (track.language ? "lang:" + track.language : "auto")}>{track.language || track.name || "Audio track " + (index + 1)}{track.isDefault ? " · Default" : ""}</option>)}</select></label>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">FFmpeg will download the selected accessible rendition and combine separate audio/video tracks where available. Quality conversion may re-encode the stream. DRM-protected streams and inaccessible media are not decrypted or bypassed.</p>
          <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setDownloadTarget(null)}>Cancel</Button><Button disabled={!desktop.isDesktop} onClick={startStreamDownload}><Download className="size-4" /> Choose location & Download</Button></div>
        </div>
      </div>}

      {item && <div className="flex min-h-0 flex-col"><div className="flex items-center justify-between border-y border-border bg-background px-3 py-2"><span className="truncate text-xs text-muted-foreground">Now playing: {item.video.title}</span><Button size="sm" variant="outline" className="h-7" onClick={() => setItem(null)}>Close player</Button></div><NativeVideoPlayer video={item.video} sourceUrl={item.url} variant="master" onOpenChange={open => !open && setItem(null)} /></div>}
    </div>
  );
}
