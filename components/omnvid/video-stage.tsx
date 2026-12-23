"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Captions, Cast, Check, ChevronDown, Download, Expand, FileVideo, Film,
  Globe, Loader2, Maximize, Minimize, Pause, PictureInPicture2, Play,
  Repeat, Save, Search, Settings2, Subtitles, Volume1, Volume2, VolumeX,
  X, Sun, AudioLines,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  currentHostname,
  deriveEmbedUrl,
  directVideoMime,
  isDirectVideo,
} from "@/lib/media";
import { getNativeVideoUrl } from "@/lib/native-videos";
import { useOmnvid } from "@/hooks/use-omnvid-state";

export interface PlayableVideo {
  id: string;
  title: string;
  creator?: string;
  /** Watch page on the provider, a direct video file URL, or `native:<id>`. */
  url: string;
  /** Iframe-ready player URL when the provider allows embedding. */
  embedUrl?: string;
  directMime?: string;
  twitchChannel?: string;
  platformId?: string;
  platformName?: string;
  thumbnail?: string;
  description?: string;
  tags?: string[];
  durationSeconds?: number;
  views?: number;
  likes?: number;
  viewers?: number;
  publishedAt?: string;
  isLive?: boolean;
}

interface VideoStageProps {
  video: PlayableVideo;
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return "0:00";
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

function subtitleToVtt(source: string) {
  if (/^WEBVTT/m.test(source)) return source;
  const body = source
    .replace(/^\uFEFF/, "")
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2")
    .replace(/^\d+\s*$/gm, "")
    .trim();
  return `WEBVTT\n\n${body}\n`;
}

export function VideoStage({ video }: VideoStageProps) {
  const { openInMainframe } = useOmnvid();
  const isNative = video.url.startsWith("native:");
  const nativeId = isNative ? video.url.slice("native:".length) : null;
  const [nativeUrl, setNativeUrl] = useState<string | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isBuffering, setIsBuffering] = useState(false);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [booster, setBooster] = useState(1);
  const [brightness, setBrightness] = useState(100);
  const [loop, setLoop] = useState(false);
  const [subtitleMenu, setSubtitleMenu] = useState(false);
  const [subtitleTracks, setSubtitleTracks] = useState<Array<{ label: string; language: string; index: number }>>([]);
  const [subtitleStyle, setSubtitleStyle] = useState({ size: 100, color: "#ffffff", background: "rgba(0,0,0,.72)" });
  const [subtitleUrl, setSubtitleUrl] = useState("");
  const [subtitleMessage, setSubtitleMessage] = useState("");
  const [selectedSubtitle, setSelectedSubtitle] = useState(-1);
  const [activeTool, setActiveTool] = useState<"volume" | "booster" | "brightness" | "subtitles" | "speed" | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const gainNode = useRef<GainNode | null>(null);
  const mediaSource = useRef<MediaElementAudioSourceNode | null>(null);
  const subtitleObjectUrls = useRef<string[]>([]);

  useEffect(() => {
    if (!isNative || !nativeId) {
      setNativeUrl(null);
      return;
    }
    let cancelled = false;
    setNativeUrl(null);
    getNativeVideoUrl(nativeId).then((url) => {
      if (!cancelled) setNativeUrl(url);
    }).catch(() => {
      if (!cancelled) setNativeUrl(null);
    });
    return () => { cancelled = true; };
  }, [isNative, nativeId]);

  const isDirect = !video.twitchChannel && !video.embedUrl && !deriveEmbedUrl(video as Parameters<typeof deriveEmbedUrl>[0]) &&
    (isNative ? Boolean(nativeUrl) : Boolean(video.directMime) || isDirectVideo(video.url));
  const directUrl = isNative ? nativeUrl : video.url;
  const mime = isDirect ? (isNative ? "video/mp4" : video.directMime ?? directVideoMime(video.url)) : undefined;

  const refreshTracks = useCallback(() => {
    const element = videoRef.current;
    if (!element) return;
    const tracks = Array.from(element.textTracks);
    setSubtitleTracks(tracks.map((track, index) => ({
      label: track.label || track.language || `Subtitle ${index + 1}`,
      language: track.language || "",
      index,
    })));
  }, []);

  const disableSubtitles = useCallback(() => {
    const element = videoRef.current;
    if (element) Array.from(element.textTracks).forEach((track) => { track.mode = "disabled"; });
    setSelectedSubtitle(-1);
    setSubtitleMessage("Subtitles off");
  }, []);

  const selectSubtitle = useCallback((index: number) => {
    const element = videoRef.current;
    if (!element) return;
    Array.from(element.textTracks).forEach((track, trackIndex) => {
      track.mode = trackIndex === index ? "showing" : "disabled";
    });
    setSelectedSubtitle(index);
    setSubtitleMessage(index < 0 ? "Subtitles off" : "Subtitle selected");
  }, []);

  const addSubtitle = useCallback(async (source: string, label: string) => {
    const element = videoRef.current;
    if (!element) return;
    const track = document.createElement("track");
    track.kind = "subtitles";
    track.label = label;
    track.srclang = "und";
    track.default = true;
    const blob = new Blob([subtitleToVtt(source)], { type: "text/vtt" });
    const objectUrl = URL.createObjectURL(blob);
    subtitleObjectUrls.current.push(objectUrl);
    track.src = objectUrl;
    element.appendChild(track);
    track.addEventListener("load", () => {
      refreshTracks();
      const tracks = Array.from(element.textTracks);
      const index = tracks.length - 1;
      selectSubtitle(index);
    }, { once: true });
    setSubtitleMessage(`Loaded: ${label}`);
    setSubtitleMenu(false);
  }, [refreshTracks, selectSubtitle]);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    if (playing) {
      hideTimer.current = setTimeout(() => {
        if (!subtitleMenu && !activeTool) setControlsVisible(false);
      }, 2600);
    }
  }, [playing, subtitleMenu, activeTool]);

  useEffect(() => {
    if (!playing) {
      setControlsVisible(true);
      if (hideTimer.current) clearTimeout(hideTimer.current);
      return;
    }
    showControls();
    return () => { if (hideTimer.current) clearTimeout(hideTimer.current); };
  }, [playing, showControls]);

  useEffect(() => () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    subtitleObjectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    void audioContext.current?.close();
  }, []);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    const onTime = () => setCurrentTime(element.currentTime || 0);
    const onDuration = () => setDuration(Number.isFinite(element.duration) ? element.duration : 0);
    const onProgress = () => { const range = element.buffered; setBuffered(range.length ? range.end(range.length - 1) : 0); };
    const onWaiting = () => setIsBuffering(true);
    const onCanPlay = () => setIsBuffering(false);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onVolume = () => { setVolume(element.volume); setMuted(element.muted); };
    const onTracks = () => refreshTracks();
    element.addEventListener("timeupdate", onTime);
    element.addEventListener("durationchange", onDuration);
    element.addEventListener("progress", onProgress);
    element.addEventListener("waiting", onWaiting);
    element.addEventListener("playing", onCanPlay);
    element.addEventListener("canplay", onCanPlay);
    element.addEventListener("play", onPlay);
    element.addEventListener("pause", onPause);
    element.addEventListener("volumechange", onVolume);
    element.addEventListener("loadedmetadata", onTracks);
    element.addEventListener("loadeddata", onTracks);
    return () => {
      element.removeEventListener("timeupdate", onTime);
      element.removeEventListener("durationchange", onDuration);
      element.removeEventListener("progress", onProgress);
      element.removeEventListener("waiting", onWaiting);
      element.removeEventListener("playing", onCanPlay);
      element.removeEventListener("canplay", onCanPlay);
      element.removeEventListener("play", onPlay);
      element.removeEventListener("pause", onPause);
      element.removeEventListener("volumechange", onVolume);
      element.removeEventListener("loadedmetadata", onTracks);
      element.removeEventListener("loadeddata", onTracks);
    };
  }, [directUrl, refreshTracks]);

  useEffect(() => {
    const element = videoRef.current;
    if (element) element.loop = loop;
  }, [loop, directUrl]);

  useEffect(() => {
    const element = videoRef.current;
    if (element) element.playbackRate = playbackRate;
  }, [playbackRate, directUrl]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: video.title, artist: video.creator || video.platformName || "OmniVid", album: video.platformName || "OmniVid", artwork: video.thumbnail ? [{ src: video.thumbnail }] : [] });
    navigator.mediaSession.setActionHandler("play", () => { void videoRef.current?.play(); });
    navigator.mediaSession.setActionHandler("pause", () => videoRef.current?.pause());
    navigator.mediaSession.setActionHandler("seekbackward", (details) => { const el = videoRef.current; if (el) el.currentTime = Math.max(0, el.currentTime - (details.seekOffset || 10)); });
    navigator.mediaSession.setActionHandler("seekforward", (details) => { const el = videoRef.current; if (el) el.currentTime = Math.min(el.duration || Infinity, el.currentTime + (details.seekOffset || 10)); });
    navigator.mediaSession.setActionHandler("seekto", (details) => { const el = videoRef.current; if (el && details.seekTime !== undefined) el.currentTime = details.seekTime; });
    return () => { for (const action of ["play", "pause", "seekbackward", "seekforward", "seekto"] as MediaSessionAction[]) { try { navigator.mediaSession.setActionHandler(action, null); } catch { /* Unsupported action. */ } } };
  }, [video.id, video.title, video.creator, video.platformName, video.thumbnail]);

  useEffect(() => {
    const element = videoRef.current;
    if (element) element.style.filter = `brightness(${brightness}%)`;
  }, [brightness]);

  function setVideoVolume(value: number) {
    const element = videoRef.current;
    if (!element) return;
    setVolume(value);
    element.volume = value;
    if (value > 0) element.muted = false;
  }

  async function setAmplification(value: number) {
    const element = videoRef.current;
    if (!element) return;
    try {
      const mediaOrigin = new URL(element.currentSrc || element.src, window.location.href).origin;
      if (mediaOrigin !== window.location.origin && !element.currentSrc.startsWith("blob:")) {
        throw new Error("This external stream does not expose audio to the Web Audio API.");
      }
      if (!audioContext.current) audioContext.current = new AudioContext();
      if (!mediaSource.current) {
        mediaSource.current = audioContext.current.createMediaElementSource(element);
        const compressor = audioContext.current.createDynamicsCompressor();
        compressor.threshold.value = -8;
        compressor.knee.value = 18;
        compressor.ratio.value = 8;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.18;
        gainNode.current = audioContext.current.createGain();
        mediaSource.current.connect(gainNode.current);
        gainNode.current.connect(compressor);
        compressor.connect(audioContext.current.destination);
      }
      await audioContext.current.resume();
      if (gainNode.current) gainNode.current.gain.value = value;
      setBooster(value);
      setErrorMessage("");
    } catch {
      setErrorMessage("Volume boost is unavailable for this external stream because the browser does not expose its audio track. Normal volume still works.");
      setBooster(1);
    }
  }

  async function castVideo() {
    const element = videoRef.current as (HTMLVideoElement & { remote?: { prompt: () => Promise<void> } }) | null;
    if (!element?.remote) {
      setErrorMessage("Casting is not supported by this browser for this video.");
      return;
    }
    try { await element.remote.prompt(); } catch { /* User dismissed or device unavailable. */ }
  }

  async function saveFrame() {
    const element = videoRef.current;
    if (!element) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = element.videoWidth;
      canvas.height = element.videoHeight;
      canvas.getContext("2d")?.drawImage(element, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Frame capture failed.");
      const link = document.createElement("a");
      const objectUrl = URL.createObjectURL(blob);
      link.href = objectUrl;
      link.download = `omnivid-frame-${Math.floor(element.currentTime)}.png`;
      link.click();
      URL.revokeObjectURL(objectUrl);
      setErrorMessage("");
    } catch {
      setErrorMessage("This website does not allow frame capture from its video stream.");
    }
  }

  async function togglePictureInPicture() {
    const element = videoRef.current;
    if (!element) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (element.requestPictureInPicture) await element.requestPictureInPicture();
      else setErrorMessage("Picture-in-Picture is not supported for this source.");
    } catch { setErrorMessage("Picture-in-Picture could not be started for this source."); }
  }

  async function toggleFullscreen() {
    const target = stageRef.current;
    if (!target) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await target.requestFullscreen();
    } catch { setErrorMessage("Fullscreen is unavailable."); }
  }

  async function loadSubtitleUrl() {
    try {
      const parsed = new URL(subtitleUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Use an HTTP or HTTPS subtitle URL.");
      const response = await fetch(parsed.toString());
      if (!response.ok) throw new Error("Could not fetch that subtitle file. The host may block cross-origin requests.");
      await addSubtitle(await response.text(), parsed.pathname.split("/").pop() || "URL subtitle");
      setSubtitleUrl("");
    } catch (cause) {
      setSubtitleMessage(cause instanceof Error ? cause.message : "Could not load subtitle URL.");
    }
  }

  async function loadSubtitleFile(file?: File) {
    if (!file) return;
    try { await addSubtitle(await file.text(), file.name); }
    catch { setSubtitleMessage("Could not read that subtitle file."); }
  }

  function openOnlineSubtitles() {
    const query = encodeURIComponent(video.title);
    window.open(`https://www.opensubtitles.com/en/search-all/q-${query}`, "_blank", "noopener,noreferrer");
  }

  if (video.twitchChannel) {
    const params = new URLSearchParams({ channel: video.twitchChannel, parent: currentHostname() });
    return <iframe key={video.id} src={`https://player.twitch.tv/?${params.toString()}`} title={video.title} className="size-full border-0" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />;
  }

  const embedSrc = video.embedUrl ?? deriveEmbedUrl(video as Parameters<typeof deriveEmbedUrl>[0]);
  if (!isDirect && embedSrc) {
    return (
      <div className="relative size-full bg-black">
        <iframe key={video.id} src={embedSrc} title={video.title} className="size-full border-0" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        <div className="pointer-events-none absolute bottom-3 right-3 rounded-md bg-black/75 px-2 py-1 text-[11px] text-white">Embedded player controls are managed by the source website</div>
      </div>
    );
  }

  if (isNative && !nativeUrl) {
    return <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center"><Loader2 className="size-8 animate-spin text-muted-foreground" aria-hidden="true" /><p className="max-w-md text-sm text-muted-foreground">Loading your video from storage…</p></div>;
  }

  if (!isDirect || !directUrl || !mime) {
    return <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center"><Film className="size-8 text-muted-foreground" aria-hidden="true" /><p className="max-w-md text-sm text-muted-foreground">This platform does not allow the video to be embedded in OmniVid&apos;s player, so it opens in the app&apos;s browser to play.</p><Button onClick={() => openInMainframe(video.url, video.title)}><Globe className="size-4" />Open in app browser</Button></div>;
  }

  return (
    <div
      ref={stageRef}
      className="group relative size-full overflow-hidden bg-black text-white"
      onMouseMove={showControls}
      onMouseEnter={showControls}
      onTouchStart={showControls}
      onClick={showControls}
      onDoubleClick={() => void toggleFullscreen()}
      onKeyDown={(event) => {
        if (event.target instanceof HTMLInputElement) return;
        if (event.key === " " || event.key.toLowerCase() === "k") {
          event.preventDefault();
          const element = videoRef.current;
          if (element) element.paused ? void element.play() : element.pause();
        } else if (event.key.toLowerCase() === "f") void toggleFullscreen();
        else if (event.key.toLowerCase() === "m") {
          const element = videoRef.current;
          if (element) element.muted = !element.muted;
        }
      }}
      tabIndex={0}
    >
      <video
        key={video.id}
        ref={videoRef}
        src={directUrl}
        autoPlay
        playsInline
        preload="auto"
        poster={video.thumbnail}
        className="size-full object-contain"
        onClick={(event) => {
          event.stopPropagation();
          const element = videoRef.current;
          if (element) element.paused ? void element.play() : element.pause();
          showControls();
        }}
      />

      <div className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/65 to-transparent transition-opacity ${controlsVisible ? "opacity-100" : "opacity-0"}`} />
      <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pb-3 pt-14 transition-opacity duration-200 ${controlsVisible ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <div className="mb-2 flex items-center gap-2 text-xs tabular-nums">
          <span>{formatTime(currentTime)}</span>
          <div className="relative min-w-0 flex-1">
            <div className="pointer-events-none absolute inset-y-0 left-0 my-auto h-1 w-full overflow-hidden rounded-full bg-white/25"><div className="h-full bg-white/45" style={{ width: `${duration ? Math.min(100, buffered / duration * 100) : 0}%` }} /></div>
            <input aria-label="Seek video" type="range" min={0} max={duration || 1} step={0.1} value={Math.min(currentTime, duration || 0)} onChange={(event) => { if (videoRef.current) videoRef.current.currentTime = Number(event.target.value); }} className="relative h-1 w-full cursor-pointer accent-emerald-400" />
          </div>
          <span>{formatTime(duration)}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/15 hover:text-white" aria-label={playing ? "Pause" : "Play"} onClick={() => { const element = videoRef.current; if (element) element.paused ? void element.play() : element.pause(); }}>
            {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
          </Button>
          <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/15 hover:text-white" aria-label="Back 10 seconds" onClick={() => { const el = videoRef.current; if (el) el.currentTime = Math.max(0, el.currentTime - 10); }}><span className="text-[10px] font-semibold">−10</span></Button>
          <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/15 hover:text-white" aria-label="Forward 10 seconds" onClick={() => { const el = videoRef.current; if (el) el.currentTime = Math.min(el.duration || Infinity, el.currentTime + 10); }}><span className="text-[10px] font-semibold">+10</span></Button>

          <div className="relative">
            <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/15 hover:text-white" aria-label="Volume controls" onClick={() => setActiveTool(activeTool === "volume" ? null : "volume")}>
              {muted || volume === 0 ? <VolumeX className="size-5" /> : volume < 0.5 ? <Volume1 className="size-5" /> : <Volume2 className="size-5" />}
            </Button>
            {activeTool === "volume" && <div className="absolute bottom-11 left-0 z-20 w-48 rounded-lg border border-white/15 bg-zinc-950 p-3 shadow-xl"><div className="mb-2 text-xs font-medium">Volume · {Math.round(volume * 100)}%</div><input aria-label="Volume" type="range" min={0} max={1} step={0.01} value={muted ? 0 : volume} onChange={(event) => setVideoVolume(Number(event.target.value))} className="w-full accent-emerald-400" /><button className="mt-2 text-xs text-white/75 hover:text-white" onClick={() => { if (videoRef.current) videoRef.current.muted = !videoRef.current.muted; }}> {muted ? "Unmute" : "Mute"} </button></div>}
          </div>

          <div className="relative">
            <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/15 hover:text-white" aria-label="Volume booster" onClick={() => setActiveTool(activeTool === "booster" ? null : "booster")}><AudioLines className="size-5" /></Button>
            {activeTool === "booster" && <div className="absolute bottom-11 left-0 z-20 w-52 rounded-lg border border-white/15 bg-zinc-950 p-3 shadow-xl"><div className="mb-2 text-xs font-medium">Volume boost · {Math.round(booster * 100)}%</div><input aria-label="Volume boost" type="range" min={1} max={6} step={0.1} value={booster} onChange={(event) => void setAmplification(Number(event.target.value))} className="w-full accent-emerald-400" /><p className="mt-2 text-[10px] leading-relaxed text-white/55">Up to 600%. Dynamic limiting helps control clipping. Some cross-origin streams do not permit amplification.</p></div>}
          </div>

          <div className="relative">
            <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/15 hover:text-white" aria-label="Brightness" onClick={() => setActiveTool(activeTool === "brightness" ? null : "brightness")}><Sun className="size-5" /></Button>
            {activeTool === "brightness" && <div className="absolute bottom-11 left-0 z-20 w-48 rounded-lg border border-white/15 bg-zinc-950 p-3 shadow-xl"><div className="mb-2 text-xs font-medium">Brightness · {brightness}%</div><input aria-label="Brightness" type="range" min={40} max={160} step={1} value={brightness} onChange={(event) => setBrightness(Number(event.target.value))} className="w-full accent-emerald-400" /><button className="mt-2 text-xs text-white/70" onClick={() => setBrightness(100)}>Reset</button></div>}
          </div>

          <div className="relative">
            <Button variant="ghost" size="icon" className={`size-9 hover:bg-white/15 hover:text-white ${subtitleMenu ? "bg-white/15 text-emerald-300" : "text-white"}`} aria-label="Subtitles" onClick={() => { setSubtitleMenu(!subtitleMenu); setActiveTool(null); showControls(); }}><Captions className="size-5" /></Button>
            {subtitleMenu && <div className="absolute bottom-11 left-0 z-30 w-72 max-w-[85vw] rounded-xl border border-white/15 bg-zinc-950 p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold">Subtitles</span><button onClick={() => setSubtitleMenu(false)} aria-label="Close subtitles"><X className="size-4" /></button></div>
              <button className="flex w-full items-center justify-between rounded-md px-2 py-2 text-left text-xs hover:bg-white/10" onClick={disableSubtitles}>Off / Remove subtitles {selectedSubtitle === -1 && <Check className="size-4 text-emerald-400" />}</button>
              <div className="my-2 border-t border-white/10 pt-2 text-[10px] font-semibold uppercase tracking-wide text-white/45">Available tracks</div>
              {subtitleTracks.length === 0 ? <p className="px-2 py-1 text-xs text-white/55">No embedded or page-provided tracks detected.</p> : subtitleTracks.map((track) => <button key={track.index} className="flex w-full items-center justify-between rounded-md px-2 py-2 text-left text-xs hover:bg-white/10" onClick={() => selectSubtitle(track.index)}>{track.label}{selectedSubtitle === track.index && <Check className="size-4 text-emerald-400" />}</button>)}
              <div className="my-2 border-t border-white/10 pt-2 text-[10px] font-semibold uppercase tracking-wide text-white/45">Add subtitles</div>
              <button className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs hover:bg-white/10" onClick={() => fileRef.current?.click()}><FileVideo className="size-4" />Load local subtitle file (.srt, .vtt)</button>
              <div className="mt-2 flex gap-1"><input value={subtitleUrl} onChange={(event) => setSubtitleUrl(event.target.value)} placeholder="Subtitle file URL" className="min-w-0 flex-1 rounded-md border border-white/15 bg-white/5 px-2 py-1.5 text-xs outline-none focus:border-emerald-400" /><Button size="sm" className="h-7 px-2" disabled={!subtitleUrl.trim()} onClick={() => void loadSubtitleUrl()}>Load</Button></div>
              <button className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs hover:bg-white/10" onClick={openOnlineSubtitles}><Search className="size-4" />Search OpenSubtitles.com</button>
              <div className="mt-2 border-t border-white/10 pt-2"><div className="mb-2 flex items-center gap-2 text-xs font-medium"><Settings2 className="size-3.5" />Appearance</div><label className="mb-1 flex justify-between text-[11px] text-white/70">Size <span>{subtitleStyle.size}%</span></label><input type="range" min={70} max={150} value={subtitleStyle.size} onChange={(event) => setSubtitleStyle((style) => ({ ...style, size: Number(event.target.value) }))} className="w-full accent-emerald-400" /><label className="mt-2 flex items-center justify-between text-[11px] text-white/70">Text colour <input type="color" value={subtitleStyle.color} onChange={(event) => setSubtitleStyle((style) => ({ ...style, color: event.target.value }))} className="h-6 w-8 border-0 bg-transparent" /></label><label className="mt-2 flex items-center justify-between text-[11px] text-white/70">Background <select value={subtitleStyle.background} onChange={(event) => setSubtitleStyle((style) => ({ ...style, background: event.target.value }))} className="rounded border border-white/15 bg-zinc-900 px-1 py-1"><option value="rgba(0,0,0,.72)">Dark</option><option value="rgba(0,0,0,0)">Transparent</option><option value="rgba(0,0,0,.35)">Light</option></select></label></div>
              {subtitleMessage && <p className="mt-2 text-[10px] text-emerald-300">{subtitleMessage}</p>}
              <p className="mt-2 text-[10px] leading-relaxed text-white/45">Web-page tracks are available when the source exposes them to the player. Online search opens OpenSubtitles; account/API access is not configured here.</p>
            </div>}
          </div>
          <input ref={fileRef} type="file" accept=".srt,.vtt,text/vtt,application/x-subrip" className="hidden" onChange={(event) => void loadSubtitleFile(event.target.files?.[0])} />

          <div className="relative">
            <Button variant="ghost" className="h-9 px-2 text-xs text-white hover:bg-white/15 hover:text-white" aria-label="Playback speed" onClick={() => setActiveTool(activeTool === "speed" ? null : "speed")}>{playbackRate}×</Button>
            {activeTool === "speed" && <div className="absolute bottom-11 right-0 z-20 w-28 rounded-lg border border-white/15 bg-zinc-950 p-1 shadow-xl">{[0.5,0.75,1,1.25,1.5,1.75,2].map((rate) => <button key={rate} className={`block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-white/10 ${playbackRate === rate ? "text-emerald-300" : "text-white"}`} onClick={() => { setPlaybackRate(rate); setActiveTool(null); }}>{rate}× {rate === 1 ? "(Normal)" : ""}</button>)}</div>}
          </div>
          <Button variant="ghost" size="icon" className={`size-9 hover:bg-white/15 hover:text-white ${loop ? "text-emerald-300" : "text-white"}`} aria-label="Loop video" aria-pressed={loop} onClick={() => setLoop(!loop)}><Repeat className="size-5" /></Button>
          <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/15 hover:text-white" aria-label="Picture in Picture" onClick={() => void togglePictureInPicture()}><PictureInPicture2 className="size-5" /></Button>
          <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/15 hover:text-white" aria-label="Cast video" onClick={() => void castVideo()}><Cast className="size-5" /></Button>
          <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/15 hover:text-white" aria-label="Save frame" onClick={() => void saveFrame()}><Save className="size-5" /></Button>
          <div className="ml-auto">
            <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/15 hover:text-white" aria-label="Fullscreen" onClick={() => void toggleFullscreen()}><Maximize className="size-5" /></Button>
          </div>
        </div>
      </div>
      {isBuffering && playing && <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"><Loader2 className="size-10 animate-spin text-white/80 drop-shadow" /></div>}
      {errorMessage && <div role="status" className="absolute left-1/2 top-3 z-40 max-w-[90%] -translate-x-1/2 rounded-lg border border-white/15 bg-black/85 px-3 py-2 text-xs text-white shadow-xl">{errorMessage}<button className="ml-3 text-white/60 hover:text-white" onClick={() => setErrorMessage("")}>Dismiss</button></div>}
      <style jsx>{`
        video::cue {
          color: ${subtitleStyle.color};
          background: ${subtitleStyle.background};
          font-size: ${subtitleStyle.size}%;
        }
      `}</style>
    </div>
  );
}
