"use client";

import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type CSSProperties,
} from "react";
import {
  Badge as BadgeIcon,
  Captions, Cast, PictureInPicture2, Repeat, Save, Sun, AudioLines, FileVideo, Search, Star, Download, Gift,
  ChevronDown, ChevronUp, Grip,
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
import {
  addComment,
  deleteComment,
  formatTimecode,
  getNativeVideo,
  getNativeVideoUrl,
  incrementViews,
  recordNativeDownload,
  recordNativeDonationClick,
  toggleLike,
  rateNativeVideo,
  type NativeVideo,
  type SrtCue,
  parseSrt,
} from "@/lib/native-videos";
import { formatAgo, formatCount, resolvePlatformBadge } from "@/lib/media";
import { NativeVideoIntelligencePanel } from "@/components/native-video-intelligence-panel";
import { BookOpen, Bookmark, Share2, MessageCircle } from "lucide-react";
import { getActiveMode } from "@/lib/adult-mode";
import {
  isSaved as isLibrarySaved,
  isLiked as isLibraryLiked,
  isFollowedChannel,
  toggleSave as toggleLibrarySave,
  toggleLike as toggleLibraryLike,
  toggleFollowChannel,
} from "@/lib/library";
import type { MediaItem } from "@/lib/aggregator/types";

interface NativeVideoPlayerProps {
  video: NativeVideo | null;
  onOpenChange: (open: boolean) => void;
  sourceUrl?: string;
  variant?: "native" | "master";
}

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const SKIP_SECONDS = 10;

function useSliderDrag(onSeek: (value: number) => void) {
  const [dragging, setDragging] = useState(false);
  const [dragValue, setDragValue] = useState<number | null>(null);
  const dragValueRef = useRef<number | null>(null);

  const start = useCallback(
    (clientX: number, left: number, max: number, width: number) => {
      const value = Math.max(0, Math.min(max, ((clientX - left) / width) * max));
      dragValueRef.current = value;
      setDragValue(value);
      setDragging(true);
      onSeek(value);
    },
    [onSeek],
  );

  const move = useCallback(
    (clientX: number, left: number, max: number, width: number) => {
      if (!dragging) return;
      const value = Math.max(0, Math.min(max, ((clientX - left) / width) * max));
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

export function NativeVideoPlayer({ video, onOpenChange, sourceUrl, variant = "native" }: NativeVideoPlayerProps) {
  const isMasterPlayer = variant === "master";
  const { activeProfile } = useOmnvid();
  const open = video !== null;
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [downloadDialogOpen, setDownloadDialogOpen] = useState(false);
  const downloadDialogRef = useRef<HTMLElement>(null);
  const downloadDragRef = useRef<{ pointerId: number; startX: number; startY: number; baseLeft: number; baseTop: number; width: number; height: number; started: boolean } | null>(null);
  const [downloadDialogPosition, setDownloadDialogPosition] = useState<{ left: number; top: number } | null>(null);

  const handleDownloadDialogPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !(event.target as HTMLElement).closest('[data-download-dialog-drag-handle="true"]') || !downloadDialogRef.current) return;
    const rect = downloadDialogRef.current.getBoundingClientRect();
    downloadDragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, baseLeft: rect.left, baseTop: rect.top, width: rect.width, height: rect.height, started: false };
    downloadDialogRef.current.setPointerCapture(event.pointerId);
  };

  const handleDownloadDialogPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = downloadDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.started && Math.hypot(deltaX, deltaY) < 4) return;
    drag.started = true;
    const gutter = 12;
    setDownloadDialogPosition({
      left: Math.min(Math.max(gutter, window.innerWidth - gutter - drag.width), Math.max(gutter, drag.baseLeft + deltaX)),
      top: Math.min(Math.max(gutter, window.innerHeight - gutter - drag.height), Math.max(gutter, drag.baseTop + deltaY)),
    });
  };

  const handleDownloadDialogPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    if (downloadDragRef.current?.pointerId !== event.pointerId) return;
    downloadDragRef.current = null;
    if (downloadDialogRef.current?.hasPointerCapture(event.pointerId)) downloadDialogRef.current.releasePointerCapture(event.pointerId);
  };
  const [downloadType, setDownloadType] = useState<"video" | "audio">("video");
  const [downloadFormat, setDownloadFormat] = useState("original");
  const [downloadQuality, setDownloadQuality] = useState("source");
  const [downloadLanguage, setDownloadLanguage] = useState("original");

  const [playing, setPlaying] = useState(false);
  const [transcriptSync, setTranscriptSync] = useState(true);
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
  const analyserNodeRef = useRef<AnalyserNode | null>(null);
  const [spectrumLevels, setSpectrumLevels] = useState<number[]>(Array(20).fill(0.08));
  const [spectrumActive, setSpectrumActive] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [scrubbing, setScrubbing] = useState(false);
  const [playerTextSize, setPlayerTextSize] = useState<"small" | "normal" | "large" | "xlarge" | "xxlarge">("large");

  // Right-panel state.
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [ratingTotal, setRatingTotal] = useState(0);
  const [ratingCount, setRatingCount] = useState(0);
  const [myRating, setMyRating] = useState(0);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(true);
  const [videoAnalysisOpen, setVideoAnalysisOpen] = useState(true);
  const [comments, setComments] = useState<NativeVideo["comments"]>([]);
  const [commentText, setCommentText] = useState("");
  const [viewCount, setViewCount] = useState(0);
  const [downloadCount, setDownloadCount] = useState(0);
  const [donationClickCount, setDonationClickCount] = useState(0);
  const libraryMode = getActiveMode(activeProfile.id);
  const libraryItem = useMemo<MediaItem | null>(() => video ? ({
    id: `native:${video.id}`,
    platformId: video.platformId,
    title: video.title,
    creator: video.channel,
    url: `native:${video.id}`,
    description: video.description,
    tags: video.tags,
    durationSeconds: video.durationSeconds,
    views: video.views,
    likes: video.likes,
    publishedAt: video.uploadedAt,
    isLive: false,
    kind: "long",
    pricing: video.pricing,
  }) : null, [video]);
  const [librarySaved, setLibrarySaved] = useState(false);
  const [libraryLiked, setLibraryLiked] = useState(false);
  const [channelFollowed, setChannelFollowed] = useState(false);

  useEffect(() => {
    if (!libraryItem) return;
    setLibrarySaved(isLibrarySaved(activeProfile.id, libraryItem.id, libraryMode));
    setLibraryLiked(isLibraryLiked(activeProfile.id, libraryItem.id, libraryMode));
    setChannelFollowed(isFollowedChannel(activeProfile.id, libraryItem.creator, libraryMode));
  }, [activeProfile.id, libraryItem, libraryMode]);

  const handleLibrarySave = () => {
    if (!libraryItem) return;
    setLibrarySaved(toggleLibrarySave(activeProfile.id, libraryItem, libraryMode));
  };
  const handleLibraryLike = () => {
    if (!libraryItem) return;
    setLibraryLiked(toggleLibraryLike(activeProfile.id, libraryItem, libraryMode));
  };
  const handleChannelFollow = () => {
    if (!libraryItem) return;
    setChannelFollowed(toggleFollowChannel(activeProfile.id, libraryItem.creator, libraryMode));
  };
  const handleShareVideo = async () => {
    if (!video) return;
    const shareData = { title: video.title, text: `${video.title} • ${video.channel} (OmniVid)` };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard) await navigator.clipboard.writeText(shareData.text);
      else setError("Sharing is not supported by this browser.");
    } catch { /* The user cancelled the native share sheet. */ }
  };
  const focusCreatorComments = () => {
    document.getElementById("native-player-creator-comments")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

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
    (sourceUrl ? Promise.resolve(sourceUrl) : getNativeVideoUrl(video.id))
      .then((objectUrl) => {
        if (cancelled) {
          if (objectUrl && !sourceUrl) URL.revokeObjectURL(objectUrl);
          return;
        }
        if (!objectUrl) {
          setError(sourceUrl ? "The remote video source could not be loaded." : "The video file could not be loaded from local storage.");
          setLoading(false);
          return;
        }
        if (!sourceUrl) objectUrlRef.current = objectUrl;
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
  }, [open, video, sourceUrl]);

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
    setDownloadCount(video.downloadCount ?? 0);
    setDonationClickCount(video.donationClickCount ?? 0);
  }, [video]);

  /* Render the player inside the app content column, not the document body. */
  useEffect(() => {
    if (!open) {
      setPortalContainer(null);
      return;
    }
    setPortalContainer(document.getElementById("omnvid-player-portal") ?? document.body);
  }, [open]);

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
        analyserNodeRef.current = audioContextRef.current.createAnalyser();
        analyserNodeRef.current.fftSize = 64;
        analyserNodeRef.current.smoothingTimeConstant = 0.78;
        mediaSourceRef.current.connect(gainNodeRef.current);
        gainNodeRef.current.connect(limiter);
        limiter.connect(analyserNodeRef.current);
        analyserNodeRef.current.connect(audioContextRef.current.destination);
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
  
  // Spectrum uses real Web Audio frequency samples. Restrict it to local blob
  // media so cross-origin sources are never routed through an opaque analyser.
  const startSpectrumAnalysis = useCallback(async () => {
    const element = videoRef.current;
    if (!element || !url?.startsWith("blob:") || sourceUrl) return;
    try {
      if (!audioContextRef.current) audioContextRef.current = new AudioContext();
      if (!mediaSourceRef.current) {
        mediaSourceRef.current = audioContextRef.current.createMediaElementSource(element);
        gainNodeRef.current = audioContextRef.current.createGain();
        const limiter = audioContextRef.current.createDynamicsCompressor();
        limiter.threshold.value = -8;
        limiter.knee.value = 18;
        limiter.ratio.value = 8;
        analyserNodeRef.current = audioContextRef.current.createAnalyser();
        analyserNodeRef.current.fftSize = 64;
        analyserNodeRef.current.smoothingTimeConstant = 0.78;
        mediaSourceRef.current.connect(gainNodeRef.current);
        gainNodeRef.current.connect(limiter);
        limiter.connect(analyserNodeRef.current);
        analyserNodeRef.current.connect(audioContextRef.current.destination);
      }
      await audioContextRef.current.resume();
      setSpectrumActive(Boolean(analyserNodeRef.current));
    } catch {
      setSpectrumActive(false);
    }
  }, [url, sourceUrl]);

  useEffect(() => {
    const analyser = analyserNodeRef.current;
    if (!playing || !spectrumActive || !analyser) {
      setSpectrumLevels(Array(20).fill(0.08));
      return;
    }
    const bins = new Uint8Array(analyser.frequencyBinCount);
    let raf = 0;
    let lastUpdate = 0;
    const sample = (now: number) => {
      raf = requestAnimationFrame(sample);
      if (now - lastUpdate < 50) return;
      lastUpdate = now;
      analyser.getByteFrequencyData(bins);
      setSpectrumLevels(Array.from({ length: 20 }, (_, index) => {
        const bin = bins[Math.min(bins.length - 1, Math.floor(index * bins.length / 20))] ?? 0;
        return Math.max(0.08, Math.min(1, bin / 255));
      }));
    };
    raf = requestAnimationFrame(sample);
    return () => cancelAnimationFrame(raf);
  }, [playing, spectrumActive]);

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
    if (!isMasterPlayer && playing && !viewedRef.current && video) {
      viewedRef.current = true;
      incrementViews(video.id);
      setViewCount((prev) => prev + 1);
    }
  }, [playing, video, isMasterPlayer]);

  /* -------------------------------- handlers ------------------------------- */
  const handleLike = () => {
    if (!video) return;
    const next = toggleLike(video.id);
    setLiked(next);
    setLikes((prev) => (next ? prev + 1 : Math.max(0, prev - 1)));
  };

  const handleDonationClick = () => {
    if (!video?.donateUrl) return;
    setDonationClickCount(recordNativeDonationClick(video.id));
    window.open(video.donateUrl, "_blank", "noopener,noreferrer");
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

  const handleDownload = () => {
    if (!url || !video) return;
    setDownloadType("video");
    setDownloadFormat("original");
    setDownloadQuality("source");
    setDownloadLanguage("original");
    setDownloadDialogPosition(null);
    setDownloadDialogOpen(true);
  };

  const startConfiguredDownload = async () => {
    if (!url || !video || downloadType !== "video" || downloadFormat !== "original" || downloadQuality !== "source" || downloadLanguage !== "original") {
      setError("The selected conversion or alternate track is not available for this source yet. Choose the original video and original audio.");
      return;
    }
    setDownloadDialogOpen(false);
    setDownloadCount(recordNativeDownload(video.id));
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Download request failed.");
      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = video.fileName || `${video.title || "video"}.${video.mimeType?.includes("webm") ? "webm" : video.mimeType?.includes("ogg") ? "ogv" : video.mimeType?.includes("quicktime") ? "mov" : video.mimeType?.includes("matroska") ? "mkv" : "mp4"}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setError("");
    } catch {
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
  const progressBoundsRef = useRef({ left: 0, width: 0 });
  const { dragging, dragValue, start, move, end: endDrag } = useSliderDrag(onSeek);

  const onProgressPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (progressMax <= 0 || event.button !== 0) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    progressBoundsRef.current = { left: rect.left, width: rect.width };
    start(event.clientX, rect.left, progressMax, rect.width);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onProgressPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const { left, width } = progressBoundsRef.current;
    if (width <= 0) return;
    move(event.clientX, left, progressMax, width);
  };
  const onProgressPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    endDrag();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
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

  if (!video || (isMasterPlayer && !sourceUrl) || !portalContainer) return null;

  const progress = (dragging && dragValue !== null ? dragValue : current) / (duration || 1);
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0;
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return createPortal((
    <>
    <div
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={() => onOpenChange(false)}
      className="native-video-player-overlay pointer-events-auto absolute inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/95 p-3 sm:p-5 lg:p-7"
    >
      <div
        data-player-text-size={playerTextSize}
        onClick={(event) => event.stopPropagation()}
        className="native-player-typography native-video-player-surface omnvid-prism-surface relative flex w-full max-w-[1440px] min-w-0 flex-col gap-4 overflow-visible rounded-2xl border border-white/15 bg-card/80 shadow-2xl backdrop-blur-2xl lg:-translate-x-1 lg:flex-row"
      >
        <style>{".native-player-typography [class~=\"text-xs\"]{font-size:calc(.75rem * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-sm\"]{font-size:calc(.875rem * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-base\"]{font-size:calc(1rem * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-lg\"]{font-size:calc(1.125rem * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-xl\"]{font-size:calc(1.25rem * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-[10px]\"]{font-size:calc(10px * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-[11px]\"]{font-size:calc(11px * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-[10.5px]\"]{font-size:calc(10.5px * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-[11.5px]\"]{font-size:calc(11.5px * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-[12px]\"]{font-size:calc(12px * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-[13px]\"]{font-size:calc(13px * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-[13.5px]\"]{font-size:calc(13.5px * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-[14px]\"]{font-size:calc(14px * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-[14.5px]\"]{font-size:calc(14.5px * var(--player-text-scale,.86))!important}.native-player-typography [class~=\"text-[15px]\"]{font-size:calc(15px * var(--player-text-scale,.86))!important}.native-player-typography[data-player-text-size=small]{--player-text-scale:.78}.native-player-typography[data-player-text-size=normal]{--player-text-scale:.88}.native-player-typography[data-player-text-size=large]{--player-text-scale:1.05}.native-player-typography[data-player-text-size=xlarge]{--player-text-scale:1.18}.native-player-typography[data-player-text-size=xxlarge]{--player-text-scale:1.32}"}</style>
        {/* Left: title + video stage with custom controls */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-1 sm:p-2 lg:gap-4 lg:p-2">
          {/* Video stage */}
          <div
            ref={stageRef}
            className="native-video-player-stage group relative w-full overflow-hidden rounded-2xl border border-white/15 bg-black shadow-xl"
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
                    key={sourceUrl || video.id}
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
                      void startSpectrumAnalysis();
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

                  {spectrumActive && playing && (
                    <div className="omnvid-live-spectrum" role="img" aria-label="Live audio spectrum">
                      {spectrumLevels.map((level, index) => (
                        <span key={index} style={{ "--spectrum-level": level } as CSSProperties} />
                      ))}
                    </div>
                  )}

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
                className={`native-video-player-controls absolute inset-x-0 bottom-0 px-3 pb-2 pt-10 transition-opacity duration-300 ${
                  controlsVisible ? "opacity-100" : "opacity-0"
                }`}
                onMouseMove={revealControls}
              >
                {/* Progress / timeline */}
                <div
                  className="group/progress relative h-3 cursor-pointer touch-none select-none"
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

                  <span className="ml-1 select-none font-mono text-sm tabular-nums text-white">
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
                          <p className="px-2 py-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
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
                              {rate === 1 && <span className="text-sm text-muted-foreground">normal</span>}
                            </button>
                          ))}
                          <div className="my-1 border-t border-border" />
                          <button type="button" onClick={() => setCustomSpeedMode((value) => !value)} aria-expanded={customSpeedMode} className="flex w-full items-center justify-between rounded px-2 py-1.5 text-sm text-foreground hover:bg-accent">
                            <span>Custom…</span><span className="text-sm text-muted-foreground">0.25×–3×</span>
                          </button>
                          {customSpeedMode && (
                            <div className="space-y-2 p-2">
                              <label htmlFor="custom-playback-speed" className="block text-sm text-muted-foreground">Custom speed (0.25× to 3×)</label>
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
                          <p className="text-sm font-semibold">Video quality</p>
                          <div className="mt-2 flex items-center justify-between rounded-md bg-accent/60 px-2 py-2 text-sm">
                            <span>Auto</span><span className="text-sm text-primary">Source quality</span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">This video is provided as a single source. Manual resolution choices appear when the source offers multiple quality streams.</p>
                        </div>
                      )}
                    </div>

                    {/* Volume booster */}
                    <div className="relative">
                      <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => setActiveTool(activeTool === "booster" ? null : "booster")} aria-label="Volume booster" title="Volume booster"><AudioLines className="size-5" /></Button>
                      {activeTool === "booster" && <div className="absolute bottom-full right-0 z-20 mb-2 w-48 rounded-lg border border-border bg-card p-3 text-foreground shadow-xl"><p className="mb-2 text-sm font-medium">Volume boost · {Math.round(booster * 100)}%</p><input aria-label="Volume boost" type="range" min={1} max={6} step={0.1} value={booster} onChange={(e) => void setAmplification(Number(e.target.value))} className="w-full accent-primary" /><p className="mt-1 text-sm text-muted-foreground">Up to 600%, with dynamic limiting to help control clipping.</p></div>}
                    </div>
                    {/* Brightness */}
                    <div className="relative">
                      <Button variant="ghost" size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => setActiveTool(activeTool === "brightness" ? null : "brightness")} aria-label="Brightness" title="Brightness"><Sun className="size-5" /></Button>
                      {activeTool === "brightness" && <div className="absolute bottom-full right-0 z-20 mb-2 w-44 rounded-lg border border-border bg-card p-3 text-foreground shadow-xl"><p className="mb-2 text-sm font-medium">Brightness · {brightness}%</p><input aria-label="Brightness" type="range" min={40} max={160} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-primary" /><button className="mt-2 text-sm text-muted-foreground" onClick={() => setBrightness(100)}>Reset</button></div>}
                    </div>
                    {/* Subtitle manager */}
                    <div className="relative">
                      <Button variant={subtitleMenuOpen ? "default" : "ghost"} size="icon" className="size-9 text-white hover:bg-white/10" onClick={() => setSubtitleMenuOpen(v => !v)} aria-label="Subtitle menu" title="Subtitles"><Captions className="size-5" /></Button>
                      {subtitleMenuOpen && <div className="absolute bottom-full right-0 z-30 mb-2 w-72 rounded-xl border border-border bg-card p-3 text-foreground shadow-2xl">
                        <div className="mb-2 flex items-center justify-between"><strong className="text-sm">Subtitles</strong><button onClick={() => setSubtitleMenuOpen(false)} aria-label="Close subtitle menu"><X className="size-4" /></button></div>
                        <button className="w-full rounded px-2 py-2 text-left text-sm hover:bg-accent" onClick={() => { setSubtitleCues([]); setSubtitlesOn(false); setSubtitleMessage("Subtitles off."); }}>Off / Remove</button>
                        <button className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-accent" onClick={() => subtitleFileRef.current?.click()}><FileVideo className="size-4" />Load local SRT/VTT file</button>
                        <div className="mt-2 flex gap-1"><Input value={subtitleUrl} onChange={e => setSubtitleUrl(e.target.value)} placeholder="Subtitle URL" className="h-8 min-w-0 text-sm" /><Button size="sm" className="h-8" disabled={!subtitleUrl.trim()} onClick={() => void loadSubtitleUrl()}>Load</Button></div>
                        <button className="mt-1 flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-accent" onClick={() => window.open(`https://www.opensubtitles.com/en/search-all/q-${encodeURIComponent(video.title)}`, "_blank", "noopener,noreferrer")}><Search className="size-4" />Search OpenSubtitles.com</button>
                        <p className="mt-2 text-sm text-muted-foreground">Embedded subtitles are shown when included in the uploaded SRT metadata. External tracks require a local file or accessible URL.</p>
                        <div className="mt-2 border-t border-border pt-2"><label className="flex items-center justify-between text-sm">Text size <span>{subtitleStyle.size}%</span></label><input type="range" min={70} max={150} value={subtitleStyle.size} onChange={e => setSubtitleStyle(v => ({ ...v, size: Number(e.target.value) }))} className="w-full" /><label className="mt-2 flex items-center justify-between text-sm">Text colour <input type="color" value={subtitleStyle.color} onChange={e => setSubtitleStyle(v => ({ ...v, color: e.target.value }))} /></label><label className="mt-2 flex items-center justify-between text-sm">Background <select value={subtitleStyle.background} onChange={e => setSubtitleStyle(v => ({ ...v, background: e.target.value }))} className="rounded border bg-background px-2 py-1"><option value="rgba(0,0,0,.82)">Dark</option><option value="rgba(0,0,0,.4)">Light</option><option value="rgba(0,0,0,0)">Transparent</option></select></label></div>
                        {subtitleMessage && <p className="mt-2 text-sm text-primary">{subtitleMessage}</p>}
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

          <div className="flex items-center justify-between gap-3 px-1">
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
              <p className="truncate text-xs text-muted-foreground">{isMasterPlayer ? "Master Player" : video.channel}</p>
            </div>
            <div className="native-player-text-size flex shrink-0 items-center gap-0.5 rounded-xl border border-white/20 bg-white/10 p-1 shadow-sm backdrop-blur-xl" role="group" aria-label="Player text size">
              <Button type="button" variant={playerTextSize === "small" ? "secondary" : "ghost"} size="icon" className="h-8 min-w-8 rounded-lg px-1 text-[11px]" onClick={() => setPlayerTextSize("small")} aria-label="Smallest text" aria-pressed={playerTextSize === "small"} title="Smallest text"><span className="whitespace-nowrap text-[11px] font-semibold tracking-tight">A−</span></Button>
              <Button type="button" variant={playerTextSize === "normal" ? "secondary" : "ghost"} size="icon" className="h-8 min-w-8 rounded-lg px-1 text-[11px]" onClick={() => setPlayerTextSize("normal")} aria-label="Small text" aria-pressed={playerTextSize === "normal"} title="Small text"><span className="whitespace-nowrap text-[11px] font-semibold tracking-tight">A</span></Button>
              <Button type="button" variant={playerTextSize === "large" ? "secondary" : "ghost"} size="icon" className="h-8 min-w-8 rounded-lg px-1 text-[11px]" onClick={() => setPlayerTextSize("large")} aria-label="Default text size" aria-pressed={playerTextSize === "large"} title="Default text size"><span className="whitespace-nowrap text-[11px] font-semibold tracking-tight">A+</span></Button>
              <Button type="button" variant={playerTextSize === "xlarge" ? "secondary" : "ghost"} size="icon" className="h-8 min-w-8 rounded-lg px-1 text-[11px]" onClick={() => setPlayerTextSize("xlarge")} aria-label="Large text" aria-pressed={playerTextSize === "xlarge"} title="Large text"><span className="whitespace-nowrap text-[11px] font-semibold tracking-tight">A++</span></Button>
              <Button type="button" variant={playerTextSize === "xxlarge" ? "secondary" : "ghost"} size="icon" className="h-8 min-w-9 rounded-lg px-1 text-[11px]" onClick={() => setPlayerTextSize("xxlarge")} aria-label="Largest text" aria-pressed={playerTextSize === "xxlarge"} title="Largest text"><span className="whitespace-nowrap text-[11px] font-semibold tracking-tight">A+++</span></Button>
            </div>
          </div>

          {/* Creator comments are only available for uploaded videos. */}
          {!isMasterPlayer && <div id="native-player-creator-comments" className="flex flex-col gap-3 border-t border-border pt-3">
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
                <p className="text-sm text-muted-foreground">No comments yet. Be the first.</p>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="rounded-lg bg-card/50 p-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{comment.author}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(comment.id)}
                        className="text-sm text-muted-foreground hover:text-destructive"
                        aria-label="Delete comment"
                      >
                        Delete
                      </button>
                    </div>
                    <p className="mt-0.5 text-sm">{comment.text}</p>
                    <span className="text-sm text-muted-foreground">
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
          </div>}
        </div>

        {/* Right: details + likes + comments */}
        <div className="native-video-player-sidebar flex w-full min-w-0 flex-col gap-3 overflow-auto border-t border-white/10 p-3 text-[15px] sm:p-4 lg:w-[22rem] lg:shrink-0 lg:border-l lg:border-t-0 xl:w-[24rem]">
          {/* Compact metadata and icon-only viewer actions */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2.5">
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title="Video views"><EyeIcon />{formatCount(viewCount)}</span>
            <span className="text-xs text-muted-foreground">{formatAgo(video.uploadedAt)}</span>
            <span className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />
            <Button variant="ghost" size="icon" className={"size-7 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground "+(liked?"text-rose-400":"")} onClick={handleLike} aria-label={liked?"Unlike video":"Like video"} aria-pressed={liked} title={`Like · ${formatCount(likes)} likes`}>
              <Heart className={`size-4 ${liked?"fill-current":""}`} />
            </Button><span className="text-[10px] tabular-nums text-muted-foreground" title="Likes">{formatCount(likes)}</span>
            <Button variant="ghost" size="icon" className="size-7 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => setRatingOpen(value => !value)} aria-label="Rate video" aria-expanded={ratingOpen} title={`Rating · ${ratingCount?(ratingTotal/ratingCount).toFixed(1)+"/10 ("+ratingCount+" ratings)":"Not rated yet"} · Your rating: ${myRating?myRating+"/10":"Not rated"}`}>
              <Star className="size-4" />
            </Button>
            <span className="text-[10px] tabular-nums text-muted-foreground" title={`Average rating: ${ratingCount?(ratingTotal/ratingCount).toFixed(1)+"/10":"No ratings"}`}>{ratingCount?(ratingTotal/ratingCount).toFixed(1):"—"}</span>
            {!isMasterPlayer && <>
            <Button variant="ghost" size="icon" className="size-7 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground" onClick={handleDonationClick} disabled={!video.donateUrl} aria-label="Support creator" title={video.donateUrl?`Support · ${formatCount(donationClickCount)} support-link opens (not confirmed payments)`:"No donation link provided"}>
              <Gift className="size-4" />
            </Button><span className="text-[10px] tabular-nums text-muted-foreground" title="Support-link opens, not confirmed payments">{formatCount(donationClickCount)}</span>
            </>}
            <Button variant="ghost" size="icon" className="size-7 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => void handleDownload()} disabled={!url || loading} aria-label="Download video" title={`Download · ${formatCount(downloadCount)} download starts on this device`}>
              <Download className="size-4" />
            </Button><span className="text-[10px] tabular-nums text-muted-foreground" title="Download starts recorded on this device">{formatCount(downloadCount)}</span>
          </div>
          {ratingOpen && (
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-muted-foreground">{myRating ? "Your rating: " + myRating + "/10" : "Rate this video"}</span>
                <span className="text-sm tabular-nums text-muted-foreground">{ratingCount ? (ratingTotal / ratingCount).toFixed(1) + " / 10 · " + ratingCount + " ratings" : "10-point scale"}</span>
              </div>
              <div className="grid grid-cols-10 gap-1" role="group" aria-label="Rate this video from one to ten">
                {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                  <button key={value} type="button" onClick={() => handleRate(value)} aria-label={"Rate " + value + " out of 10"} aria-pressed={myRating === value} className={"flex h-9 items-center justify-center rounded-md border text-sm font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " + (value <= myRating ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:border-primary hover:text-foreground")}>
                    {value}
                  </button>
                ))}
              </div>
            </div>
          )}

                    {/* Browse Feed-style actions for the currently playing upload. */}
          <div className="flex flex-wrap items-center gap-1 border-t border-border pt-2.5" role="group" aria-label="Video actions">
            <Button type="button" variant={librarySaved ? "secondary" : "ghost"} size="icon" className="size-8" onClick={handleLibrarySave} aria-label={librarySaved ? "Remove from Watch Later" : "Save to Watch Later"} aria-pressed={librarySaved} title={librarySaved ? "Saved to Watch Later" : "Save to Watch Later"}>
              <Save className={`size-4 ${librarySaved ? "text-primary" : ""}`} />
            </Button>
            <Button type="button" variant={libraryLiked ? "secondary" : "ghost"} size="icon" className="size-8" onClick={handleLibraryLike} aria-label={libraryLiked ? "Unlike video" : "Like video"} aria-pressed={libraryLiked} title={libraryLiked ? "Liked" : "Like video"}>
              <Heart className={`size-4 ${libraryLiked ? "fill-current text-rose-500" : ""}`} />
            </Button>
            <Button type="button" variant={channelFollowed ? "secondary" : "ghost"} size="icon" className="size-8" onClick={handleChannelFollow} aria-label={channelFollowed ? "Unfollow channel" : "Follow channel"} aria-pressed={channelFollowed} title={channelFollowed ? "Following channel" : "Follow channel"}>
              <BookOpen className={`size-4 ${channelFollowed ? "text-primary" : ""}`} />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="size-8" onClick={handleShareVideo} aria-label="Share video" title="Share video">
              <Share2 className="size-4" />
            </Button>
            {!isMasterPlayer && <Button type="button" variant="ghost" size="icon" className="size-8" onClick={focusCreatorComments} aria-label="Jump to comments" title="Comments">
              <MessageSquare className="size-4" />
            </Button>}
            <span className="ml-1 text-[11px] text-muted-foreground">Save · Like · Follow · Share</span>
          </div>

          {/* Collapsible Video Analysis workspace */}
          <section className="flex flex-col gap-3 border-t border-border pt-3">
            <button
              type="button"
              onClick={() => setVideoAnalysisOpen((value) => !value)}
              aria-expanded={videoAnalysisOpen}
              aria-controls="native-video-analysis-panel"
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <Captions className="size-4" />
                Video Analysis
              </span>
              {videoAnalysisOpen ? <ChevronUp className="size-4 text-muted-foreground" /> : <ChevronDown className="size-4 text-muted-foreground" />}
            </button>
            {videoAnalysisOpen && (
              <div id="native-video-analysis-panel" className="min-w-0">
                <NativeVideoIntelligencePanel video={video} cues={subtitleCues} current={current} onSeek={onSeek} sync={transcriptSync} onSyncChange={setTranscriptSync} />
              </div>
            )}
          </section>
        </div>
      </div>
      {downloadDialogOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-3" role="presentation" onClick={() => setDownloadDialogOpen(false)}>
          <section
            ref={downloadDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="download-options-title"
            onClick={event => event.stopPropagation()}
            onPointerDown={handleDownloadDialogPointerDown}
            onPointerMove={handleDownloadDialogPointerMove}
            onPointerUp={handleDownloadDialogPointerUp}
            onPointerCancel={handleDownloadDialogPointerUp}
            style={downloadDialogPosition ? { position: "fixed", left: downloadDialogPosition.left, top: downloadDialogPosition.top, transform: "none" } : undefined}
            className="relative w-full max-w-xl rounded-2xl border border-border bg-card p-4 shadow-2xl sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div><h2 id="download-options-title" className="text-lg font-semibold">Download options</h2><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{video.title}</p></div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" data-download-dialog-drag-handle="true" aria-label="Drag download options" title="Drag popup" className="inline-flex size-8 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground opacity-75 transition-colors hover:bg-accent hover:text-foreground active:cursor-grabbing"><Grip className="size-4" /></button>
                <Button variant="ghost" size="icon" className="size-8" onClick={() => setDownloadDialogOpen(false)} aria-label="Close download options"><X className="size-4" /></Button>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Download type">
              <button type="button" onClick={() => setDownloadType("video")} aria-pressed={downloadType === "video"} className={`rounded-lg border p-3 text-left text-sm ${downloadType === "video" ? "border-primary bg-primary/10" : "border-border"}`}><FileVideo className="mb-1 size-5" />Video</button>
              <button type="button" onClick={() => setDownloadType("audio")} aria-pressed={downloadType === "audio"} className={`rounded-lg border p-3 text-left text-sm ${downloadType === "audio" ? "border-primary bg-primary/10" : "border-border"}`}><AudioLines className="mb-1 size-5" />Audio only</button>
            </div>
            {downloadType === "video" ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-medium">Video format
                  <select value={downloadFormat} onChange={event => setDownloadFormat(event.target.value)} className="h-10 rounded-md border border-border bg-background px-3 text-sm">
                    <option value="original">Original format ({formatLabel(video.mimeType)})</option>
                    <option value="mp4" disabled={!video.mimeType?.includes("mp4")}>MP4 {video.mimeType?.includes("mp4") ? "(source)" : "(conversion unavailable)"}</option>
                    <option value="webm" disabled={!video.mimeType?.includes("webm")}>WebM {video.mimeType?.includes("webm") ? "(source)" : "(conversion unavailable)"}</option>
                    <option value="mkv" disabled={!video.mimeType?.includes("matroska")}>MKV (conversion unavailable)</option>
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-medium">Video quality
                  <select value={downloadQuality} onChange={event => setDownloadQuality(event.target.value)} className="h-10 rounded-md border border-border bg-background px-3 text-sm">
                    <option value="source">Original source quality</option>
                    <option value="1080" disabled>1080p (not provided by source)</option>
                    <option value="720" disabled>720p (not provided by source)</option>
                    <option value="480" disabled>480p (not provided by source)</option>
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-medium sm:col-span-2">Audio language / track
                  <select value={downloadLanguage} onChange={event => setDownloadLanguage(event.target.value)} className="h-10 rounded-md border border-border bg-background px-3 text-sm">
                    <option value="original">Original audio track (language metadata unavailable)</option>
                  </select>
                </label>
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-border bg-muted/30 p-3 text-sm">
                <p className="font-medium">Audio extraction is not available for this source yet.</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Audio-only export needs a media conversion pipeline. OmniVid will not rename a video file or offer a fake audio download.</p>
              </div>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">Only source-provided quality and tracks are selectable. Format conversion, alternate audio tracks and language-specific exports will appear when the source or conversion engine makes them available.</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDownloadDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => void startConfiguredDownload()} disabled={downloadType !== "video" || downloadFormat !== "original" || downloadQuality !== "source" || downloadLanguage !== "original"}><Download className="mr-1.5 size-4" />Download original</Button>
            </div>
          </section>
        </div>
      )}
    </div>
    </>
  ), portalContainer);
}

function formatLabel(mimeType?: string): string {
  const type = (mimeType || "").toLowerCase();
  if (type.includes("webm")) return "WebM";
  if (type.includes("ogg")) return "Ogg";
  if (type.includes("quicktime")) return "MOV";
  if (type.includes("matroska")) return "MKV";
  if (type.includes("mp4")) return "MP4";
  return "source";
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