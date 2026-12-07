"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  RotateCcw,
  RotateCw,
  Badge as BadgeIcon,
  Heart,
  MessageSquare,
  Pause,
  Play,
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
  toggleLike,
  type NativeVideo,
  type SrtCue,
  parseSrt,
} from "@/lib/native-videos";
import { formatAgo, formatCount, resolvePlatformBadge } from "@/lib/media";

interface NativeVideoPlayerProps {
  video: NativeVideo | null;
  onOpenChange: (open: boolean) => void;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SKIP_SECONDS = 10;

export function NativeVideoPlayer({ video, onOpenChange }: NativeVideoPlayerProps) {
  const { activeProfile } = useOmnvid();
  const open = video !== null;
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showSpeed, setShowSpeed] = useState(false);
  const [subtitlesOn, setSubtitlesOn] = useState(false);

  // Comments/likes mirror the store; refresh after mutations.
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [comments, setComments] = useState<NativeVideo["comments"]>([]);
  const [commentText, setCommentText] = useState("");
  const [viewCount, setViewCount] = useState(0);

  const platform = useMemo(() => resolvePlatformBadge("native"), []);
  const cues = useMemo<SrtCue[]>(() => (video?.srt ? parseSrt(video.srt) : []), [video?.srt]);
  const activeCue = useMemo(
    () => cues.find((cue) => current >= cue.start && current <= cue.end) ?? null,
    [cues, current],
  );

  // Load the blob URL whenever a new video is opened; revoke the previous one.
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

  // Sync local display state from the store when the video changes/opens.
  useEffect(() => {
    if (!video) return;
    setLikes(video.likes);
    setLiked(video.liked);
    setComments(video.comments);
    setViewCount(video.views);
  }, [video]);

  // Lock body scroll + Esc to close + keyboard playback shortcuts.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onOpenChange(false);
        return;
      }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      const el = videoRef.current;
      if (!el) return;
      if (event.key === " " || event.key === "k") {
        event.preventDefault();
        togglePlay();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        el.currentTime = Math.max(0, el.currentTime - SKIP_SECONDS);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        el.currentTime = Math.min(el.duration || 0, el.currentTime + SKIP_SECONDS);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onOpenChange]);

  // Count a view once the video actually starts playing for the first time.
  const viewedRef = useRef(false);
  useEffect(() => {
    if (playing && !viewedRef.current && video) {
      viewedRef.current = true;
      const updated = getNativeVideo(video.id);
      if (updated && updated.views === viewCount) {
        incrementViews(video.id);
        setViewCount(viewCount + 1);
      }
    }
  }, [playing, video, viewCount]);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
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

  const onSeek = (value: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = value;
    setCurrent(value);
  };

  const onVolume = (value: number) => {
    const el = videoRef.current;
    setVolume(value);
    if (el) {
      el.volume = value;
      el.muted = value === 0;
    }
    setMuted(value === 0);
  };

  const toggleMute = () => {
    const el = videoRef.current;
    const next = !muted;
    setMuted(next);
    if (el) el.muted = next;
  };

  const onRate = (rate: number) => {
    setSpeed(rate);
    if (videoRef.current) videoRef.current.playbackRate = rate;
    setShowSpeed(false);
  };

  const handleLike = () => {
    if (!video) return;
    const next = toggleLike(video.id);
    setLiked(next);
    setLikes((prev) => (next ? prev + 1 : Math.max(0, prev - 1)));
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

  if (!video) return null;

  const progress = duration > 0 ? (current / duration) * 100 : 0;
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={() => onOpenChange(false)}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/95 p-3 sm:p-4 lg:p-6"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex w-full max-w-7xl flex-col gap-4 overflow-hidden rounded-2xl bg-card shadow-2xl lg:flex-row"
      >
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
              <h2 className="line-clamp-2 text-base font-semibold text-foreground sm:text-lg">
                {video.title}
              </h2>
              <p className="truncate text-xs text-muted-foreground">{video.channel}</p>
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

          {/* Video stage + custom controls */}
          <div className="relative w-full overflow-hidden rounded-xl border border-border bg-black">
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
                    poster={undefined}
                    className="size-full bg-black"
                    onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                    onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                    onEnded={() => setPlaying(false)}
                    onClick={togglePlay}
                  />
                  {/* Subtitle overlay */}
                  {subtitlesOn && activeCue && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-4 pb-6 text-center">
                      <span className="rounded bg-black/75 px-2 py-1 text-base font-medium text-white sm:text-lg">
                        {activeCue.text}
                      </span>
                    </div>
                  )}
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
                </>
              ) : null}
            </div>

            {/* Custom control bar */}
            {url && (
              <div className="flex flex-col gap-2 bg-black/90 px-3 py-2 text-white">
                {/* Timeline */}
                <div className="group relative flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={duration || 0}
                    step={0.1}
                    value={current}
                    onChange={(e) => onSeek(Number(e.target.value))}
                    aria-label="Seek"
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/25 accent-primary"
                    style={{
                      background: `linear-gradient(to right, var(--primary) ${progress}%, rgba(255,255,255,0.25) ${progress}%)`,
                    }}
                  />
                </div>

                <div className="flex items-center gap-1">
                  {/* Play / pause */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-white hover:bg-white/10"
                    onClick={togglePlay}
                    aria-label={playing ? "Pause" : "Play"}
                  >
                    {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
                  </Button>

                  {/* 10s backward / forward */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-white hover:bg-white/10"
                    onClick={() => skip(-SKIP_SECONDS)}
                    aria-label="Back 10 seconds"
                    title="Back 10s"
                  >
                    <RotateCcw className="size-4.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-white hover:bg-white/10"
                    onClick={() => skip(SKIP_SECONDS)}
                    aria-label="Forward 10 seconds"
                    title="Forward 10s"
                  >
                    <RotateCw className="size-4.5" />
                  </Button>

                  <span className="ml-1 select-none font-mono text-xs tabular-nums">
                    {formatTimecode(current)} / {formatTimecode(duration)}
                  </span>

                  <div className="ml-auto flex items-center gap-1">
                    {/* Volume */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-white hover:bg-white/10"
                      onClick={toggleMute}
                      aria-label={muted ? "Unmute" : "Mute"}
                    >
                      <VolumeIcon className="size-5" />
                    </Button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={muted ? 0 : volume}
                      onChange={(e) => onVolume(Number(e.target.value))}
                      aria-label="Volume"
                      className="h-1 w-20 cursor-pointer appearance-none rounded-full bg-white/25 accent-primary"
                      style={{
                        background: `linear-gradient(to right, var(--primary) ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.25) ${(muted ? 0 : volume) * 100}%)`,
                      }}
                    />

                    {/* Subtitles toggle */}
                    <Button
                      variant={subtitlesOn ? "default" : "ghost"}
                      size="icon"
                      className={`size-8 hover:bg-white/10 ${subtitlesOn ? "bg-primary text-primary-foreground" : "text-white"}`}
                      onClick={() => setSubtitlesOn((v) => !v)}
                      aria-label={subtitlesOn ? "Hide subtitles" : "Show subtitles"}
                      title="Subtitles"
                    >
                      <BadgeIcon className="size-4.5" />
                    </Button>

                    {/* Speed */}
                    <div className="relative">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-white hover:bg-white/10"
                        onClick={() => setShowSpeed((v) => !v)}
                        aria-label="Playback speed"
                        title={`Speed ${speed}x`}
                      >
                        {speed}×
                      </Button>
                      {showSpeed && (
                        <div className="absolute bottom-full right-0 z-10 mb-2 w-28 rounded-lg border border-border bg-card p-1 shadow-xl">
                          {SPEEDS.map((rate) => (
                            <button
                              key={rate}
                              type="button"
                              onClick={() => onRate(rate)}
                              className={`flex w-full items-center justify-center rounded px-2 py-1.5 text-sm hover:bg-accent ${
                                rate === speed ? "font-semibold text-primary" : "text-foreground"
                              }`}
                            >
                              {rate}× {rate === 1 ? "(normal)" : ""}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: details + likes + comments */}
        <div className="flex w-full flex-col gap-3 overflow-auto border-t border-border p-4 lg:w-80 lg:shrink-0 lg:border-l lg:border-t-0">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <EyeIcon /> {formatCount(viewCount)} views
              </span>
              <span className="text-muted-foreground/60">·</span>
              <span>{formatAgo(video.uploadedAt)}</span>
            </div>
            {video.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {video.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-[11px]">
                    #{tag}
                  </Badge>
                ))}
              </div>
            )}
            {video.description && (
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                {video.description}
              </p>
            )}
          </div>

          {/* Likes */}
          <div className="border-t border-border pt-3">
            <Button
              variant={liked ? "default" : "outline"}
              className="w-full gap-2"
              onClick={handleLike}
            >
              <Heart className={`size-4 ${liked ? "fill-current" : ""}`} />
              {formatCount(likes)} {likes === 1 ? "Like" : "Likes"}
            </Button>
          </div>

          {/* Comments */}
          <div className="flex flex-col gap-3 border-t border-border pt-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <MessageSquare className="size-4" />
              {comments.length} {comments.length === 1 ? "Comment" : "Comments"}
            </div>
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
          </div>
        </div>
      </div>
    </div>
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
