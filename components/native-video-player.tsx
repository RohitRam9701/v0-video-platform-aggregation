"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Badge as BadgeIcon,
  Captions, Cast, PictureInPicture2, Repeat, Save, Sun, AudioLines, FileVideo, Search, Star, Download, Gift,
  ChevronDown, ChevronUp, Clipboard, Sparkles,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings2,
  Gauge,
  Heart,
  MessageSquare,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { listAtlasVisionModels } from "@/lib/atlas-models";
import {
  addComment,
  deleteComment,
  formatTimecode,
  getNativeVideo,
  getNativeVideoUrl,
  incrementViews,
  toggleLike,
  rateNativeVideo,
  type NativeVideo,
  type SrtCue,
  parseSrt,
} from "@/lib/native-videos";
import { formatAgo, formatCount, resolvePlatformBadge } from "@/lib/media";

interface NativeVideoPlayerProps {
  video: NativeVideo | null;
  onOpenChange: (open: boolean) => void;
}

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const SKIP_SECONDS = 10;

function useSliderDrag(onSeek: (value: number) => void) {
  const [dragging, setDragging] = useState(false);
  const [dragValue, setDragValue] = useState<number | null>(null);
  const dragValueRef = useRef<number | null>(null);

  const start = useCallback(
    (clientX: number, max: number, width: number) => {
      const value = (clientX / width) * max;
      dragValueRef.current = value;
      setDragValue(value);
      setDragging(true);
      onSeek(value);
    },
    [onSeek],
  );

  const move = useCallback(
    (clientX: number, max: number, width: number) => {
      if (!dragging) return;
      const value = Math.max(0, Math.min(max, (clientX / width) * max));
      dragValueRef.current = value;
      setDragValue(value);
    },
    [dragging],
  );

  const end = useCallback(() => {
    if (dragValueRef.current !== null) {
      onSeek(dragValueRef.current);
    }
    dragValueRef.current = null;
    setDragValue(null);
    setDragging(false);
  }, [onSeek]);

  return { dragging, dragValue, start, move, end };
}

export function NativeVideoPlayer({ video, onOpenChange }: NativeVideoPlayerProps) {
  const { activeProfile } = useOmnvid();
  const open = video !== null;
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [customSpeed, setCustomSpeed] = useState(1.1);
  const [customSpeedMode, setCustomSpeedMode] = useState(false);
  const [showSpeed, setShowSpeed] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showQuality, setShowQuality] = useState(false);
  const [subtitlesOn, setSubtitlesOn] = useState(false);
  const [subtitleCues, setSubtitleCues] = useState<SrtCue[]>([]);
  const [subtitleMenuOpen, setSubtitleMenuOpen] = useState(false);
  const [subtitleUrl, setSubtitleUrl] = useState("");
  const [subtitleMessage, setSubtitleMessage] = useState("");
  const [subtitleStyle, setSubtitleStyle] = useState({ size: 100, color: "#ffffff", background: "rgba(0,0,0,.82)" });
  const [brightness, setBrightness] = useState(100);
  const [booster, setBooster] = useState(1);
  const [loop, setLoop] = useState(false);
  const [activeTool, setActiveTool] = useState<"volume" | "booster" | "brightness" | null>(null);
  const subtitleFileRef = useRef<HTMLInputElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const mediaSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [scrubbing, setScrubbing] = useState(false);
  const [playerTextSize, setPlayerTextSize] = useState<"small" | "normal" | "large">("normal");

  // Right-panel state.
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [ratingTotal, setRatingTotal] = useState(0);
  const [ratingCount, setRatingCount] = useState(0);
  const [myRating, setMyRating] = useState(0);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(true);
  const [comments, setComments] = useState<NativeVideo["comments"]>([]);
  const [commentText, setCommentText] = useState("");
  const [viewCount, setViewCount] = useState(0);
  const [descExpanded, setDescExpanded] = useState(false);

  const platform = useMemo(() => resolvePlatformBadge("native"), []);
  const activeCue = useMemo(
    () => subtitleCues.find((cue) => current >= cue.start && current <= cue.end) ?? null,
    [subtitleCues, current],
  );

  /* --------------------------- load the video blob --------------------------- */
  useEffect(() => {
    let cancelled = false;
    if (!open || !video) {
      setUrl(null);
      return;
    }
    setLoading(true);
    setError("");
    getNativeVideoUrl(video.id)
      .then((objectUrl) => {
        if (cancelled) {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          return;
        }
        if (!objectUrl) {
          setError("The video file could not be loaded from local storage.");
          setLoading(false);
          return;
        }
        objectUrlRef.current = objectUrl;
        setUrl(objectUrl);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load the video.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [open, video]);

  useEffect(() => {
    setSubtitleCues(video?.srt ? parseSrt(video.srt) : []);
    setSubtitlesOn(Boolean(video?.srt));
    setSubtitleMessage("");
    setSubtitleUrl("");
  }, [video?.id, video?.srt]);

  useEffect(() => () => { void audioContextRef.current?.close(); }, []);

  /* ----------------------------- sync store state ---------------------------- */
  useEffect(() => {
    if (!video) return;
    setLikes(video.likes);
    setLiked(video.liked);
    setRatingTotal(video.ratingTotal ?? 0);
    setRatingCount(video.ratingCount ?? 0);
    setMyRating(video.myRating ?? 0);
    setRatingOpen(false);
    setComments(video.comments);
    setViewCount(video.views);
  }, [video]);

  /* ------------------------------ body scroll lock -------------------------- */
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  /* -------------------------------- fullscreen ------------------------------ */
  useEffect(() => {
    const onFsChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  /* ------------------------------ keyboard shortcuts ------------------------- */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // In fullscreen let the browser exit first; otherwise close the player.
        if (!document.fullscreenElement) onOpenChange(false);
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      const el = videoRef.current;
      const stage = stageRef.current;
      switch (event.key) {
        case " ":
        case "k":
          event.preventDefault();
          togglePlay();
          break;
        case "j":
          event.preventDefault();
          skip(-SKIP_SECONDS);
          break;
        case "l":
          event.preventDefault();
          skip(SKIP_SECONDS);
          break;
        case "ArrowLeft":
          event.preventDefault();
          skip(-5);
          break;
        case "ArrowRight":
          event.preventDefault();
          skip(5);
          break;
        case "ArrowUp":
          event.preventDefault();
          changeVolume(Math.min(1, volume + 0.1));
          break;
        case "ArrowDown":
          event.preventDefault();
          changeVolume(Math.max(0, volume - 0.1));
          break;
        case "m":
          event.preventDefault();
          toggleMute();
          break;
        case "f":
          event.preventDefault();
          toggleFullscreen();
          break;
        case "c":
          event.preventDefault();
          setSubtitlesOn((v) => !v);
          break;
        default:
          if (/^[0-9]$/.test(event.key) && el && Number.isFinite(el.duration)) {
            event.preventDefault();
            onSeek((Number(event.key) / 10) * el.duration);
          }
      }
      if (stage) revealControls();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onOpenChange, volume, playing]);

  /* ------------------------------ auto-hide controls ------------------------- */
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setControlsVisible(false);
    }, 2800);
  }, []);

  useEffect(() => {
    if (!open) return;
    revealControls();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [open, revealControls]);

  /* --------------------------------- playback ------------------------------ */
  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused || el.ended) {
      el.play().catch(() => undefined);
    } else {
      el.pause();
    }
  }, []);

  const skip = useCallback((delta: number) => {
    const el = videoRef.current;
    if (!el || !Number.isFinite(el.duration)) return;
    el.currentTime = Math.min(el.duration, Math.max(0, el.currentTime + delta));
  }, []);

  const onSeek = useCallback((value: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.min(el.duration || value, Math.max(0, value));
    setCurrent(el.currentTime);
  }, []);

  const changeVolume = useCallback((value: number) => {
    const v = Math.max(0, Math.min(1, value));
    setVolume(v);
    const el = videoRef.current;
    if (el) {
      el.volume = v;
      el.muted = v === 0;
    }
    setMuted(v === 0);
  }, []);

  const toggleMute = useCallback(() => {
    const el = videoRef.current;
    const next = !muted;
    setMuted(next);
    if (el) {
      el.muted = next;
      if (!next && el.volume === 0) {
        el.volume = 0.5;
        setVolume(0.5);
      }
    }
  }, [muted]);

  const onRate = useCallback((rate: number) => {
    setSpeed(rate);
    if (videoRef.current) videoRef.current.playbackRate = rate;
    setShowSpeed(false);
    setShowSettings(false);
    setCustomSpeedMode(false);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (!document.fullscreenElement) {
      stage.requestFullscreen?.().catch(() => undefined);
    } else {
      document.exitFullscreen?.().catch(() => undefined);
    }
  }, []);

  const loadSubtitleText = useCallback((raw: string, label: string) => {
    const parsed = parseSrt(raw);
    if (!parsed.length) { setSubtitleMessage("No valid SRT/VTT cues were found."); return; }
    setSubtitleCues(parsed);
    setSubtitlesOn(true);
    setSubtitleMessage(`Loaded ${parsed.length} subtitle cues from ${label}.`);
    setSubtitleMenuOpen(false);
  }, []);

  const loadSubtitleUrl = useCallback(async () => {
    try {
      const parsedUrl = new URL(subtitleUrl);
      if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error("Use an HTTP or HTTPS subtitle URL.");
      const response = await fetch(parsedUrl.toString());
      if (!response.ok) throw new Error("Subtitle download failed. The host may block cross-origin requests.");
      loadSubtitleText(await response.text(), parsedUrl.pathname.split("/").pop() || "URL");
      setSubtitleUrl("");
    } catch (cause) {
      setSubtitleMessage(cause instanceof Error ? cause.message : "Could not load subtitle URL.");
    }
  }, [subtitleUrl, loadSubtitleText]);

  const setAmplification = useCallback(async (value: number) => {
    const element = videoRef.current;
    if (!element) return;
    try {
      if (!audioContextRef.current) audioContextRef.current = new AudioContext();
      if (!mediaSourceRef.current) {
        mediaSourceRef.current = audioContextRef.current.createMediaElementSource(element);
        gainNodeRef.current = audioContextRef.current.createGain();
        const limiter = audioContextRef.current.createDynamicsCompressor();
        limiter.threshold.value = -8;
        limiter.knee.value = 18;
        limiter.ratio.value = 8;
        mediaSourceRef.current.connect(gainNodeRef.current);
        gainNodeRef.current.connect(limiter);
        limiter.connect(audioContextRef.current.destination);
      }
      await audioContextRef.current.resume();
      if (gainNodeRef.current) gainNodeRef.current.gain.value = value;
      setBooster(value);
      setError("");
    } catch {
      setError("Volume boost is unavailable for this media source. Normal volume remains available.");
      setBooster(1);
    }
  }, []);

  const saveFrame = useCallback(async () => {
    const element = videoRef.current;
    if (!element || !element.videoWidth) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = element.videoWidth;
      canvas.height = element.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      context.drawImage(element, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Frame capture failed");
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `omnivid-frame-${Math.floor(element.currentTime)}.png`;
      anchor.click();
      URL.revokeObjectURL(objectUrl);
      setError("");
    } catch {
      setError("Could not save this frame. The browser may restrict capture for this video.");
    }
  }, []);

  const castVideo = useCallback(async () => {
    const element = videoRef.current as (HTMLVideoElement & { remote?: { prompt: () => Promise<void> } }) | null;
    if (!element?.remote) { setError("Casting is not supported by this browser."); return; }
    try { await element.remote.prompt(); } catch { /* User dismissed the device picker. */ }
  }, []);

  const togglePip = useCallback(async () => {
    const element = videoRef.current;
    if (!element) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (element.requestPictureInPicture) await element.requestPictureInPicture();
      else setError("Picture-in-Picture is not supported by this browser.");
    } catch { setError("Picture-in-Picture could not be started."); }
  }, []);

  /* --------------------------- count a view once ----------------------------- */
  const viewedRef = useRef(false);
  useEffect(() => {
    if (playing && !viewedRef.current && video) {
      viewedRef.current = true;
      incrementViews(video.id);
      setViewCount((prev) => prev + 1);
    }
  }, [playing, video]);

  /* -------------------------------- handlers ------------------------------- */
  const handleLike = () => {
    if (!video) return;
    const next = toggleLike(video.id);
    setLiked(next);
    setLikes((prev) => (next ? prev + 1 : Math.max(0, prev - 1)));
  };

  const handleRate = (value: number) => {
    if (!video) return;
    const result = rateNativeVideo(video.id, value);
    if (!result) return;
    setRatingTotal(result.ratingTotal);
    setRatingCount(result.ratingCount);
    setMyRating(result.myRating);
    setRatingOpen(false);
  };

  const handleDownload = async () => {
    if (!url || !video) return;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Download request failed.");
      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = video.fileName || `${video.title || "video"}.mp4`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setError("");
    } catch {
      // Some remote storage hosts disallow fetch through CORS. Keep a direct
      // download attempt as a fallback; browsers may open cross-origin URLs.
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = video.fileName || `${video.title || "video"}.mp4`;
      anchor.rel = "noopener noreferrer";
      anchor.click();
    }
  };

  const handleComment = () => {
    if (!video || !commentText.trim()) return;
    const comment = addComment(video.id, activeProfile.name, commentText);
    if (comment) {
      setComments((prev) => [comment, ...prev]);
      setCommentText("");
    }
  };

  const handleDeleteComment = (commentId: string) => {
    if (!video) return;
    deleteComment(video.id, commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  // Progress bar drag (pointer events).
  const progressMax = duration || 0;
  const progressWidthRef = useRef(0);
  const { dragging, dragValue, start, move, end: endDrag } = useSliderDrag(onSeek);

  const onProgressPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    progressWidthRef.current = rect.width;
    start(event.clientX, progressMax, rect.width);
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  };
  const onProgressPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    move(event.clientX, progressMax, progressWidthRef.current);
  };
  const onProgressPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    endDrag();
    try {
      (event.target as HTMLElement).releasePointerCapture(event.pointerId);
    } catch {
      // ignore
    }
  };

  const handleVideoClick = () => {
    // Double-click toggles fullscreen; single click toggles play.
    const el = videoRef.current;
    if (el && Number.isFinite(el.duration)) {
      // Simple single/double click disambiguation.
      revealControls();
    }
    togglePlay();
  };

  if (!video) return null;

  const progress = (scrubbing && dragValue !== null ? dragValue : current) / (duration || 1);
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0;
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={() => onOpenChange(false)}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/95 p-2 sm:p-3 lg:p-4"
    >
      <div
        data-player-text-size={playerTextSize}
        onClick={(event) => event.stopPropagation()}
        className="native-player-typography flex w-full max-w-[1600px] flex-col gap-4 overflow-hidden rounded-2xl bg-card shadow-2xl lg:-translate-x-2 lg:flex-row"
      >
        <style>{".native-player-typography [class~=\"text-xs\"]{font-size:calc(.75rem * var(--player-text-scale,1))!important}.native-player-typography [class~=\"text-sm\"]{font-size:calc(.875rem * var(--player-text-scale,1))!important}.native-player-typography [class~=\"text-base\"]{font-size:calc(1rem * var(--player-text-scale,1))!important}.native-player-typography [class~=\"text-lg\"]{font-size:calc(1.125rem * var(--player-text-scale,1))!important}.native-player-typography [class~=\"text-xl\"]{font-size:calc(1.25rem * var(--player-text-scale,1))!important}.native-player-typography [class~=\"text-[10px]\"]{font-size:calc(10px * var(--player-text-scale,1))!important}.native-player-typography [class~=\"text-[11px]\"]{font-size:calc(11px * var(--player-text-scale,1))!important}.native-player-typography[data-player-text-size=small]{--player-text-scale:.9}.native-player-typography[data-player-text-size=normal]{--player-text-scale:1}.native-player-typography[data-player-text-size=large]{--player-text-scale:1.18}"}</style>
        {/* Left: title + video stage with custom controls */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 lg:gap-4">
          <div className="flex items-start justify-between gap-3 px-1">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-2">
                <Badge
                  className="border-0 gap-1.5 font-semibold"
                  style={{ backgroundColor: `${platform?.color}22`, color: platform?.color }}
                >
                  <span
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: platform?.color }}
                    aria-hidden="true"
                  />
                  {platform?.name ?? "My Videos"}
                </Badge>
              </div>
<h2 className="line-clamp-2 text-left text-base font-semibold text-foreground sm:text-lg">{video.title}</h2>
              <p className="truncate text-xs text-muted-foreground">{video.channel}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1 rounded-lg border border-border bg-background/70 p-1" role="group" aria-label="Player text size">
              <Button type="button" variant={playerTextSize === "small" ? "secondary" : "ghost"} size="icon" className="size-8" onClick={() => setPlayerTextSize("small")} aria-label="Smaller text"><span className="text-xs font-semibold">A−</span></Button>
              <Button type="button" variant={playerTextSize === "normal" ? "secondary" : "ghost"} size="icon" className="size-8" onClick={() => setPlayerTextSize("normal")} aria-label="Default text size"><span className="text-sm font-semibold">A</span></Button>
              <Button type="button" variant={playerTextSize === "large" ? "secondary" : "ghost"} size="icon" className="size-8" onClick={() => setPlayerTextSize("large")} aria-label="Larger text"><span className="text-base font-semibold">A+</span></Button>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="size-9 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => onOpenChange(false)}
              aria-label="Close player"
            >
              <X className="size-5" />
            </Button>
          </div>

          {/* Video stage */}
          <div
            ref={stageRef}
            className="group relative w-full overflow-hidden rounded-xl border border-border bg-black"
            onMouseMove={revealControls}
            onMouseLeave={() => playing && setControlsVisible(false)}
          >
            <div className="aspect-video w-full">
              {loading ? (
                <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
                  Loading video…
                </div>
              ) : error ? (
                <div className="flex size-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-destructive">
                  {error}
                </div>
              ) : url ? (
                <>
                  <video
                    ref={videoRef}
                    key={video.id}
                    src={url}
                    className="size-full cursor-pointer bg-black object-contain"
                    style={{ filter: `brightness(${brightness}%)` }}
                    loop={loop}
                    onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                    onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
                    onProgress={(e) => {
                      const el = e.currentTarget;
                      if (el.buffered.length && Number.isFinite(el.duration)) {
                        setBuffered(el.buffered.end(el.buffered.length - 1));
                      }
                    }}
                    onPlay={() => {
                      setPlaying(true);
                      revealControls();
                    }}
                    onPause={() => {
                      setPlaying(false);
                      setControlsVisible(true);
                    }}
                    onEnded={() => {
                      setPlaying(false);
                      setControlsVisible(true);
                    }}
                    onClick={handleVideoClick}
                  />

                  {/* Buffering spinner */}
                  {loading && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="size-10 animate-spin rounded-full border-4 border-white/20 border-t-primary" />
                    </div>
                  )}

                  {/* Subtitle overlay */}
                  {subtitlesOn && activeCue && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-4 pb-20 text-center">
                      <span className="rounded bg-black/80 px-2 py-1 text-base font-medium text-white drop-shadow sm:text-lg">
                        {activeCue.text}
                      </span>
                    </div>
                  )}

                  {/* Center play button when paused */}
                  {!playing && (
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label="Play"
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      <span className="flex size-16 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-transform hover:scale-110">
                        <Play className="size-7 fill-white" />
                      </span>
                    </button>
                  )}

                  {/* Loading spinner while waiting */}
                  {playing && !buffered && duration > 0 && current > buffered && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="size-10 animate-spin rounded-full border-4 border-white/20 border-t-primary" />
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* Control bar (auto-hides while playing) */}
            {url && (
              <div
                className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-black/40 px-3 pb-2 pt-10 transition-opacity duration-300 ${
                  controlsVisible ? "opacity-100" : "opacity-0"
                }`}
                onMouseMove={revealControls}
              >
                {/* Progress / timeline */}
                <div
                  className="group/progress relative h-3 cursor-pointer"
                  onPointerDown={onProgressPointerDown}
                  onPointerMove={onProgressPointerMove}
                  onPointerUp={onProgressPointerUp}
                  onPointerCancel={onProgressPointerUp}
                >
                  <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-white/25" />
                  <div
                    className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/40"
                    style={{ width: `${bufferedPct}%` }}
                  />
                  <div
                    className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-primary"
                    style={{ width: `${progress * 100}%` }}
                  />
                  <div
                    className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary opacity-0 shadow transition-opacity group-hover/progress:opacity-100"
                    style={{ left: `${progress * 100}%` }}
                  />
                </div>

                <div className="mt-1 flex items-center gap-1">
                  {/* Play / pause */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 text-white hover:bg-white/10"
                    onClick={togglePlay}
                    aria-label={playing ? "Pause" : "Play"}
                  >
                    {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
                  </Button>

                  {/* 10s backward / forward */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 text-white hover:bg-white/10"
                    onClick={() => skip(-SKIP_SECONDS)}
                    aria-label="Back 10 seconds"
                    title="Back 10s (j)"
                  >
                    <RotateCcw className="size-4.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 text-white hover:bg-white/10"
                    onClick={() => skip(SKIP_SECONDS)}
                    aria-label="Forward 10 seconds"
                    title="Forward 10s (l)"
                  >
                    <RotateCw className="size-4.5" />
                  </Button>

                  <span className="ml-1 select-none font-mono text-xs tabular-nums text-white">
                    {formatTimecode(current)} / {formatTimecode(duration)}
                  </span>

                  <div className="ml-auto flex items-center gap-1">
                    {/* Volume */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-9 text-white hover:bg-white/10"
                      onClick={toggleMute}
                      aria-label={muted ? "Unmute" : "Mute"}
                      title="Mute (m)"
                    >
                      <VolumeIcon className="size-5" />
                    </Button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={muted ? 0 : volume}
                      onChange={(e) => changeVolume(Number(e.target.value))}
                      aria-label="Volume"
                      className="h-1 w-24 cursor-pointer appearance-none rounded-full bg-white/25 accent-primary"
                      style={{
                        background: `linear-gradient(to right, var(--primary) ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.25) ${(muted ? 0 : volume) * 100}%)`,
                      }}
                    />

                    {/* Subtitles toggle */}
                    {subtitleCues.length > 0 && (
                      <Button
                        variant={subtitlesOn ? "default" : "ghost"}
                        size="icon"
                        className={`size-9 hover:bg-white/10 ${
                          subtitlesOn ? "bg-primary text-primary-foreground" : "text-white"
                        }`}
                        onClick={() => setSubtitlesOn((v) => !v)}
                        aria-label={subtitlesOn ? "Hide subtitles" : "Show subtitles"}
                        title="Subtitles (c)"
                      >
                        <BadgeIcon className="size-4.5" />
                      </Button>
                    )}

                    {/* Settings: speed */}
                    <div className="relative">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-9 text-white hover:bg-white/10"
                        onClick={() => {
                          setShowSettings((v) => !v);
                          setShowSpeed((v) => !v);
                          setShowQuality(false);
                        }}
                        aria-label="Playback settings"
                        title={`Playback speed · ${speed}×`}
                      >
                        <Gauge className="size-5" />
                      </Button>
                      {showSettings && (
                        <div className="absolute bottom-full right-0 z-10 mb-2 w-44 rounded-lg border border-border bg-card p-1 shadow-xl">
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            Playback speed
                          </p>
                          {SPEEDS.map((rate) => (
                            <button
                              key={rate}
                              type="button"
                              onClick={() => onRate(rate)}
                              className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-sm hover:bg-accent ${
                                rate === speed ? "font-semibold text-primary" : "text-foreground"
                              }`}
                            >
                              <span>{rate}×</span>
                              {rate === 1 && <span className="text-[10px] text-muted-foreground">normal</span>}
                            </button>
                          ))}
                          <div className="my-1 border-t border-border" />
                          <button type="button" onClick={() => setCustomSpeedMode((value) => !value)} aria-expanded={customSpeedMode} className="flex w-full items-center justify-between rounded px-2 py-1.5 text-sm text-foreground hover:bg-accent">
                            <span>Custom…</span><span className="text-[10px] text-muted-foreground">0.25×–3×</span>
                          </button>
                          {customSpeedMode && (
                            <div className="space-y-2 p-2">
                              <label htmlFor="custom-playback-speed" className="block text-xs text-muted-foreground">Custom speed (0.25× to 3×)</label>
                              <div className="flex items-center gap-2">
                                <input id="custom-playback-speed" type="number" min="0.25" max="3" step="0.05" value={customSpeed} onChange={(event) => setCustomSpeed(Number(event.target.value))} className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm text-foreground" />
                                <Button size="sm" className="h-9" disabled={!Number.isFinite(customSpeed) || customSpeed < 0.25 || customSpeed > 3} onClick={() => onRate(Math.round(customSpeed * 100) / 100)}>Apply</Button>
                              </div>
                            </div>
                          )}
                          {subtitleCues.length > 0 && (
                            <>
                              <div className="my-1 border-t border-border" />
                              <button
                                type="button"
                                onClick={() => {
                                  setSubtitlesOn((v) => !v);
                                }}
                                className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-sm hover:bg-accent ${
                                  subtitlesOn ? "font-semibold text-primary" : "text-foreground"
                                }`}
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  <BadgeIcon className="size-3.5" /> Subtitles
                                </span>
                                {subtitlesOn ? "On" : "Off"}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Video quality */}
                    <div className="relative">
                      <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => { setShowQuality((value) => !value); setShowSettings(false); setShowSpeed(false); }} aria-label="Video quality" title="Video quality">
                        <Settings2 className="size-5" />
                      </Button>
                      {showQuality && (
                        <div className="absolute bottom-full right-0 z-20 mb-2 w-52 rounded-lg border border-border bg-card p-3 text-foreground shadow-xl">
                          <p className="text-xs font-semibold">Video quality</p>
                          <div className="mt-2 flex items-center justify-between rounded-md bg-accent/60 px-2 py-2 text-sm">
                            <span>Auto</span><span className="text-xs text-primary">Source quality</span>
                          </div>
                          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">This video is provided as a single source. Manual resolution choices appear when the source offers multiple quality streams.</p>
                        </div>
                      )}
                    </div>

                    {/* Volume booster */}
                    <div className="relative">
                      <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => setActiveTool(activeTool === "booster" ? null : "booster")} aria-label="Volume booster" title="Volume booster"><AudioLines className="size-5" /></Button>
                      {activeTool === "booster" && <div className="absolute bottom-full right-0 z-20 mb-2 w-48 rounded-lg border border-border bg-card p-3 text-foreground shadow-xl"><p className="mb-2 text-xs font-medium">Volume boost · {Math.round(booster * 100)}%</p><input aria-label="Volume boost" type="range" min={1} max={2} step={0.05} value={booster} onChange={(e) => void setAmplification(Number(e.target.value))} className="w-full accent-primary" /><p className="mt-1 text-[10px] text-muted-foreground">Up to 200%, with dynamic limiting.</p></div>}
                    </div>
                    {/* Brightness */}
                    <div className="relative">
                      <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => setActiveTool(activeTool === "brightness" ? null : "brightness")} aria-label="Brightness" title="Brightness"><Sun className="size-5" /></Button>
                      {activeTool === "brightness" && <div className="absolute bottom-full right-0 z-20 mb-2 w-44 rounded-lg border border-border bg-card p-3 text-foreground shadow-xl"><p className="mb-2 text-xs font-medium">Brightness · {brightness}%</p><input aria-label="Brightness" type="range" min={40} max={160} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-primary" /><button className="mt-2 text-xs text-muted-foreground" onClick={() => setBrightness(100)}>Reset</button></div>}
                    </div>
                    {/* Subtitle manager */}
                    <div className="relative">
                      <Button variant={subtitleMenuOpen ? "default" : "ghost"} size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => setSubtitleMenuOpen(v => !v)} aria-label="Subtitle menu" title="Subtitles"><Captions className="size-5" /></Button>
                      {subtitleMenuOpen && <div className="absolute bottom-full right-0 z-30 mb-2 w-72 rounded-xl border border-border bg-card p-3 text-foreground shadow-2xl">
                        <div className="mb-2 flex items-center justify-between"><strong className="text-sm">Subtitles</strong><button onClick={() => setSubtitleMenuOpen(false)} aria-label="Close subtitle menu"><X className="size-4" /></button></div>
                        <button className="w-full rounded px-2 py-2 text-left text-xs hover:bg-accent" onClick={() => { setSubtitleCues([]); setSubtitlesOn(false); setSubtitleMessage("Subtitles off."); }}>Off / Remove</button>
                        <button className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-xs hover:bg-accent" onClick={() => subtitleFileRef.current?.click()}><FileVideo className="size-4" />Load local SRT/VTT file</button>
                        <div className="mt-2 flex gap-1"><Input value={subtitleUrl} onChange={e => setSubtitleUrl(e.target.value)} placeholder="Subtitle URL" className="h-8 min-w-0 text-xs" /><Button size="sm" className="h-8" disabled={!subtitleUrl.trim()} onClick={() => void loadSubtitleUrl()}>Load</Button></div>
                        <button className="mt-1 flex w-full items-center gap-2 rounded px-2 py-2 text-left text-xs hover:bg-accent" onClick={() => window.open(`https://www.opensubtitles.com/en/search-all/q-${encodeURIComponent(video.title)}`, "_blank", "noopener,noreferrer")}><Search className="size-4" />Search OpenSubtitles.com</button>
                        <p className="mt-2 text-[10px] text-muted-foreground">Embedded subtitles are shown when included in the uploaded SRT metadata. External tracks require a local file or accessible URL.</p>
                        <div className="mt-2 border-t border-border pt-2"><label className="flex items-center justify-between text-xs">Text size <span>{subtitleStyle.size}%</span></label><input type="range" min={70} max={150} value={subtitleStyle.size} onChange={e => setSubtitleStyle(v => ({ ...v, size: Number(e.target.value) }))} className="w-full" /><label className="mt-2 flex items-center justify-between text-xs">Text colour <input type="color" value={subtitleStyle.color} onChange={e => setSubtitleStyle(v => ({ ...v, color: e.target.value }))} /></label><label className="mt-2 flex items-center justify-between text-xs">Background <select value={subtitleStyle.background} onChange={e => setSubtitleStyle(v => ({ ...v, background: e.target.value }))} className="rounded border bg-background px-2 py-1"><option value="rgba(0,0,0,.82)">Dark</option><option value="rgba(0,0,0,.4)">Light</option><option value="rgba(0,0,0,0)">Transparent</option></select></label></div>
                        {subtitleMessage && <p className="mt-2 text-[10px] text-primary">{subtitleMessage}</p>}
                      </div>}
                    </div>
                    <input ref={subtitleFileRef} type="file" accept=".srt,.vtt,text/vtt,application/x-subrip" className="hidden" onChange={e => { const file = e.target.files?.[0]; if (file) void file.text().then(text => loadSubtitleText(text, file.name)); e.currentTarget.value = ""; }} />
                    <Button variant={loop ? "default" : "ghost"} size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => setLoop(v => !v)} aria-label="Loop video" aria-pressed={loop} title="Loop"><Repeat className="size-5" /></Button>
                    <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => void togglePip()} aria-label="Picture in Picture" title="Picture in Picture"><PictureInPicture2 className="size-5" /></Button>
                    <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => void castVideo()} aria-label="Cast video" title="Cast"><Cast className="size-5" /></Button>
                    <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => void saveFrame()} aria-label="Save frame" title="Save frame"><Save className="size-5" /></Button>

                    {/* Fullscreen */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-9 text-white hover:bg-white/10"
                      onClick={toggleFullscreen}
                      aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
                      title="Fullscreen (f)"
                    >
                      {fullscreen ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: details + likes + comments */}
        <div className="flex w-full flex-col gap-3 overflow-auto border-t border-border p-4 lg:w-[26rem] lg:shrink-0 lg:border-l lg:border-t-0 xl:w-[30rem]">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <EyeIcon /> {formatCount(viewCount)} views
              </span>
              <span className="text-muted-foreground/60">·</span>
              <span>{formatAgo(video.uploadedAt)}</span>
            </div>

            {/* Description */}
            {video.description && (
              <div>
                <p
                  className={`whitespace-pre-wrap text-sm text-muted-foreground ${
                    descExpanded ? "" : "line-clamp-2"
                  }`}
                >
                  {video.description}
                </p>
                {video.description.length > 60 && (
                  <button
                    type="button"
                    onClick={() => setDescExpanded((v) => !v)}
                    className="text-xs font-medium text-primary"
                  >
                    {descExpanded ? "Show less" : "...more"}
                  </button>
                )}
              </div>
            )}

            {video.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {video.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-[11px]">
                    #{tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Viewer actions */}
          <div className="border-t border-border pt-3">
            <div className="grid grid-cols-4 gap-2">
              <Button variant={liked ? "default" : "outline"} className="min-w-0 gap-1.5 px-2" onClick={handleLike} aria-pressed={liked}>
                <Heart className={`size-4 shrink-0 ${liked ? "fill-current" : ""}`} />
                <span className="truncate">{formatCount(likes)}</span>
              </Button>
              <Button variant={ratingOpen ? "default" : "outline"} className="min-w-0 gap-1.5 px-2" onClick={() => setRatingOpen((value) => !value)} aria-expanded={ratingOpen}>
                <Star className="size-4 shrink-0" />
                <span className="truncate">{ratingCount ? (ratingTotal / ratingCount).toFixed(1) + "/10" : "Rate"}</span>
              </Button>
              <Button variant="outline" className="min-w-0 gap-1.5 px-2" disabled={!video.donateUrl} onClick={() => { if (video.donateUrl) window.open(video.donateUrl, "_blank", "noopener,noreferrer"); }} title={video.donateUrl ? "Support the creator" : "No donation link provided"}>
                <Gift className="size-4 shrink-0" />
                <span className="truncate">Donate</span>
              </Button>
              <Button variant="outline" className="min-w-0 gap-1.5 px-2" onClick={() => void handleDownload()} disabled={!url || loading}>
                <Download className="size-4 shrink-0" />
                <span className="truncate">Download</span>
              </Button>
            </div>
            {ratingOpen && (
              <div className="mt-3 rounded-lg border border-border bg-muted/30 p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-muted-foreground">{myRating ? "Your rating: " + myRating + "/10" : "Rate this video"}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{ratingCount ? (ratingTotal / ratingCount).toFixed(1) + " / 10 · " + ratingCount + " ratings" : "10-point scale"}</span>
                </div>
                <div className="grid grid-cols-10 gap-1" role="group" aria-label="Rate this video from one to ten">
                  {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                    <button key={value} type="button" onClick={() => handleRate(value)} aria-label={"Rate " + value + " out of 10"} aria-pressed={myRating === value} className={"flex h-9 items-center justify-center rounded-md border text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " + (value <= myRating ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:border-primary hover:text-foreground")}>
                      {value}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Collapsible comments */}
          <div className="flex flex-col gap-3 border-t border-border pt-3">
            <button type="button" onClick={() => setCommentsOpen((value) => !value)} aria-expanded={commentsOpen} className="flex w-full items-center justify-between gap-2 text-left">
              <span className="flex items-center gap-2 text-sm font-medium">
                <MessageSquare className="size-4" />
                {comments.length} {comments.length === 1 ? "Comment" : "Comments"}
              </span>
              {commentsOpen ? <ChevronUp className="size-4 text-muted-foreground" /> : <ChevronDown className="size-4 text-muted-foreground" />}
            </button>
            {commentsOpen && (
              <>
            <div className="flex flex-col gap-2">
              {comments.length === 0 ? (
                <p className="text-xs text-muted-foreground">No comments yet. Be the first.</p>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="rounded-lg bg-card/50 p-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium">{comment.author}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(comment.id)}
                        className="text-[10px] text-muted-foreground hover:text-destructive"
                        aria-label="Delete comment"
                      >
                        Delete
                      </button>
                    </div>
                    <p className="mt-0.5 text-sm">{comment.text}</p>
                    <span className="text-[10px] text-muted-foreground">
                      {formatAgo(comment.createdAt)}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="flex gap-2">
              <Input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleComment();
                }}
                placeholder="Add a comment…"
              />
              <Button onClick={handleComment} disabled={!commentText.trim()} size="sm">
                Post
              </Button>
            </div>
              </>
            )}
          </div>
          <NativeVideoIntelligencePanel video={video} cues={subtitleCues} current={current} onSeek={onSeek} />
        </div>
      </div>
    </div>
  );
}

function NativeVideoIntelligencePanel({ video, cues, current, onSeek }: {
  video: NativeVideo;
  cues: SrtCue[];
  current: number;
  onSeek: (seconds: number) => void;
}) {
  const { activeProfile } = useOmnvid();
  const models = listAtlasVisionModels(activeProfile.id);
  type Tab = "transcript" | "analysis" | "library";
  type Section = "overview" | "key-takeaways" | "detailed-analysis" | "faqs";
  type Category = "Vocabulary" | "Sentences" | "Phrases" | "Notes";
  type Item = { id: string; category: Category; text: string; timestamp?: number };
  const [tab, setTab] = useState<Tab>("transcript");
  const [section, setSection] = useState<Section>("overview");
  const [query, setQuery] = useState("");
  const [sync, setSync] = useState(true);
  const [analysis, setAnalysis] = useState<Partial<Record<Section, string>>>({});
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [category, setCategory] = useState<Category>("Vocabulary");
  const [saveTarget, setSaveTarget] = useState<{ text: string; timestamp: number } | null>(null);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [note, setNote] = useState("");
  const [speaking, setSpeaking] = useState<string | null>(null);
  const key = "omnivid-learning-library-" + video.id;
  const labels: Record<Section, string> = { overview: "Overview", "key-takeaways": "Key Takeaways", "detailed-analysis": "Detailed Analysis", faqs: "FAQs" };
  const categories: Category[] = ["Vocabulary", "Sentences", "Phrases", "Notes"];
  const filtered = cues.filter((cue) => cue.text.toLowerCase().includes(query.toLowerCase()));
  const saved = items.filter((item) => item.category === category && item.text.toLowerCase().includes(libraryQuery.toLowerCase()));

  useEffect(() => {
    setAnalysis({});
    setError("");
    try { const raw = localStorage.getItem(key); setItems(raw ? JSON.parse(raw) : []); } catch { setItems([]); }
  }, [video.id, key]);
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(items)); } catch { /* Storage may be unavailable. */ } }, [items, key]);
  useEffect(() => () => { if (typeof window !== "undefined") window.speechSynthesis?.cancel(); }, [video.id]);

  const save = (text: string, timestamp?: number, target: Category = "Sentences") => {
    if (!text.trim()) return;
    setItems((old) => [{ id: crypto.randomUUID(), category: target, text: text.trim(), timestamp }, ...old]);
  };
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); } catch { /* Clipboard permission may be unavailable. */ } };
  const read = (text: string, id: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onstart = () => setSpeaking(id);
    utterance.onend = () => setSpeaking(null);
    utterance.onerror = () => setSpeaking(null);
    window.speechSynthesis.speak(utterance);
  };
  const generate = async () => {
    const model = models[0];
    if (!model) { setError("Add a vision-capable model in Atlas Discovery Agent settings to generate AI analysis."); return; }
    if (!cues.length) { setError("Attach an SRT/VTT transcript before generating analysis."); return; }
    const instructions: Record<Section, string> = {
      overview: "Write a concise overview of the video's topic, purpose, and main points.",
      "key-takeaways": "Extract the most important key takeaways as specific, non-repetitive bullets.",
      "detailed-analysis": "Write a detailed structured analysis of concepts, explanations, examples, and practical implications.",
      faqs: "Create 5 to 8 useful FAQs with accurate answers based only on the transcript."
    };
    setGenerating(true); setError("");
    try {
      const response = await fetch("/api/atlas-model", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ baseUrl: model.baseUrl, model: model.model, apiKey: model.apiKey, prompt: "You are an educational video analysis assistant. " + instructions[section] + "\n\nVideo: " + video.title + "\nChannel: " + video.channel + "\n\nTranscript:\n" + cues.map((cue) => "[" + formatTimecode(cue.start) + "] " + cue.text).join("\n").slice(0, 24000) }) });
      const result = await response.json();
      if (!response.ok || !result.ok || typeof result.text !== "string") throw new Error(result.error || "The AI provider could not generate the analysis.");
      setAnalysis((old) => ({ ...old, [section]: result.text }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Video analysis failed."); }
    finally { setGenerating(false); }
  };
  const transcript = cues.map((cue) => "[" + formatTimecode(cue.start) + "] " + cue.text).join("\n");

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card/60" aria-label="Video learning workspace">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5">
        <div className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /><span className="text-sm font-semibold">Video workspace</span></div>
        <div className="flex flex-wrap gap-1 rounded-lg bg-muted/50 p-1" role="tablist" aria-label="Video workspace tabs">
          {([["transcript", "Transcript"], ["analysis", "AI Analysis"], ["library", "Learning Library"]] as [Tab, string][]).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={"rounded-md px-2.5 py-1.5 text-xs font-medium " + (tab === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{label}</button>)}
        </div>
      </div>

      {tab === "transcript" && <div className="relative flex flex-col gap-3 p-3">
        <div className="flex items-center justify-between gap-2"><div><p className="text-sm font-semibold">Transcript</p><p className="text-xs text-muted-foreground">{video.srt ? "Uploaded subtitle track" : "Transcript unavailable"}</p></div><div className="flex items-center gap-1"><Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" disabled={!cues.length} onClick={() => void copy(transcript)}><Clipboard className="size-3.5" />Copy All</Button><Button variant="outline" size="sm" className="h-8 text-xs" disabled={!cues.length} onClick={() => read(transcript, "transcript-all")}>Read All</Button></div></div>
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search transcript…" className="h-9 text-sm" />
        <div className="flex justify-between text-xs text-muted-foreground"><span>{video.srt ? "Uploaded subtitle language" : "No transcript language available"}</span><span>{filtered.length} lines</span></div>
        {cues.length ? <div className="max-h-[26rem] space-y-2 overflow-y-auto pr-1">{filtered.map((cue, index) => {
          const active = sync && current >= cue.start && current <= cue.end;
          return <article key={cue.start + "-" + index} className={"rounded-lg border p-3 " + (active ? "border-primary/50 bg-primary/10" : "border-border bg-background/60")}>
            <button type="button" onClick={() => onSeek(cue.start)} className="mb-1 block font-mono text-xs tabular-nums text-primary hover:underline">[{formatTimecode(cue.start)}]</button>
            <p className="select-text whitespace-pre-wrap text-sm leading-relaxed text-foreground">{cue.text}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3"><button type="button" onClick={() => void copy(cue.text)} className="text-xs text-muted-foreground hover:text-foreground">Copy</button><button type="button" onClick={() => setSaveTarget({ text: cue.text, timestamp: cue.start })} className="text-xs text-muted-foreground hover:text-primary">Save to Library</button><button type="button" onClick={() => read(cue.text, "cue-" + index)} className="text-xs text-muted-foreground hover:text-foreground">{speaking === "cue-" + index ? "Speaking…" : "Read aloud"}</button></div>
            {saveTarget?.timestamp === cue.start && <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-muted/50 p-2">
              <select aria-label="Choose Learning Library category" value={category} onChange={(event) => setCategory(event.target.value as Category)} className="h-8 rounded-md border border-border bg-background px-2 text-xs">{categories.map((entry) => <option key={entry} value={entry}>{entry}</option>)}</select>
              <Button size="sm" className="h-8 text-xs" onClick={() => { save(saveTarget.text, saveTarget.timestamp, category); setSaveTarget(null); }}>Save item</Button>
              <button type="button" onClick={() => setSaveTarget(null)} className="text-xs text-muted-foreground">Cancel</button>
            </div>}
          </article>;
        })}{!filtered.length && <p className="py-4 text-center text-sm text-muted-foreground">No transcript lines match your search.</p>}</div> : <p className="rounded-lg bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground">No transcript is attached. Add an SRT/VTT subtitle track in the player controls to make timestamped transcript lines available here.</p>}
        <div className="sticky bottom-3 z-10 flex justify-end pb-1"><Button variant={sync ? "default" : "outline"} size="sm" className="h-9 rounded-full px-4 shadow-lg" onClick={() => setSync((value) => !value)} aria-pressed={sync}>Sync to Video</Button></div>
      </div>}

      {tab === "analysis" && <div className="flex flex-col gap-3 p-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-muted/50 p-1" role="tablist" aria-label="AI analysis sections">{(Object.keys(labels) as Section[]).map((id) => <button key={id} type="button" role="tab" aria-selected={section === id} onClick={() => setSection(id)} className={"flex-1 rounded-md px-2 py-2 text-xs font-medium " + (section === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{labels[id]}</button>)}</div>
        <div className="flex items-center justify-between gap-2"><div><p className="text-sm font-semibold">{labels[section]}</p><p className="text-xs text-muted-foreground">Generated from this video's transcript</p></div><Button size="sm" className="h-9 gap-1.5 text-xs" onClick={() => void generate()} disabled={generating || !cues.length}><Sparkles className="size-3.5" />{generating ? "Generating…" : analysis[section] ? "Regenerate" : "Generate"}</Button></div>
        {analysis[section] ? <div className="max-h-[28rem] overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted/40 p-4 text-sm leading-relaxed text-foreground selection:bg-primary/20">{analysis[section]}</div> : <p className="rounded-lg bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground">{cues.length ? models.length ? "Generate this section with your configured Atlas model. Analysis is grounded in the available transcript." : "Add a vision-capable model in Atlas Discovery Agent settings to generate this section." : "Attach an SRT/VTT transcript first. Analysis is generated from the transcript, not invented sample text."}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {analysis[section] && <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => read(analysis[section] || "", "analysis-" + section)}>Read aloud</Button><Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => void copy(analysis[section] || "")}><Clipboard className="size-3.5" />Copy section</Button></div>}
      </div>}

      {tab === "library" && <div className="flex flex-col gap-3 p-3">
        <div><p className="text-sm font-semibold">Learning Library</p><p className="text-xs text-muted-foreground">{items.length} saved items from this video</p></div>
        <Input value={libraryQuery} onChange={(event) => setLibraryQuery(event.target.value)} placeholder="Search saved material…" className="h-9 text-sm" />
        <div className="flex flex-wrap gap-1.5">{categories.map((entry) => <button key={entry} type="button" onClick={() => setCategory(entry)} aria-pressed={category === entry} className={"rounded-full border px-3 py-1.5 text-xs font-medium " + (category === entry ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>{entry} <span className="ml-1 opacity-70">{items.filter((item) => item.category === entry).length}</span></button>)}</div>
        {category === "Notes" && <div className="rounded-lg border border-border p-3"><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Write a note for this video…" rows={3} className="w-full resize-y rounded-md border border-border bg-background p-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring" /><div className="mt-2 flex justify-end"><Button size="sm" className="h-8 text-xs" disabled={!note.trim()} onClick={() => { save(note, current, "Notes"); setNote(""); }}>Save Note</Button></div></div>}
        <div className="max-h-[26rem] space-y-2 overflow-y-auto pr-1">{saved.length ? saved.map((item) => <article key={item.id} className="rounded-lg border border-border bg-background/60 p-3">
          {typeof item.timestamp === "number" && <button type="button" onClick={() => onSeek(item.timestamp!)} className="mb-1 font-mono text-xs text-primary hover:underline">[{formatTimecode(item.timestamp)}]</button>}
          <p className="select-text whitespace-pre-wrap text-sm leading-relaxed text-foreground">{item.text}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3"><button type="button" onClick={() => void copy(item.text)} className="text-xs text-muted-foreground hover:text-foreground">Copy</button><button type="button" onClick={() => read(item.text, item.id)} className="text-xs text-muted-foreground hover:text-foreground">{speaking === item.id ? "Speaking…" : "Read aloud"}</button><button type="button" onClick={() => setItems((old) => old.filter((entry) => entry.id !== item.id))} className="text-xs text-destructive hover:underline">Remove</button></div>
        </article>) : <p className="rounded-lg bg-muted/40 p-4 text-center text-sm text-muted-foreground">{libraryQuery ? "No saved items match your search." : "Nothing saved in this category yet. Save transcript lines or add a note to build this library."}</p>}</div>
      </div>}
    </section>
  );
}
function EyeIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}