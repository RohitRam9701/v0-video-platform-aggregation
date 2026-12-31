"use client";

import { useEffect } from "react";
import { Globe, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { MediaItem } from "@/lib/aggregator/types";
import { resolvePlatformBadge } from "@/lib/media";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { getActiveMode } from "@/lib/adult-mode";
import { recordWatch } from "@/lib/library";
import { VideoStage, type PlayableVideo } from "@/components/omnvid/video-stage";
import { VideoDetails } from "@/components/omnvid/video-details";
import { NativeVideoPlayer } from "@/components/native-video-player";
import { getNativeVideo } from "@/lib/native-videos";

interface VideoPlayerProps {
  /** The video to play, or null when the player is closed. */
  item: MediaItem | null;
  onOpenChange: (open: boolean) => void;
}

/** Builds the full-metadata playable object handed to the VideoStage. */
function toPlayable(item: MediaItem, platformName?: string): PlayableVideo {
  return {
    id: item.id,
    title: item.title,
    creator: item.creator,
    url: item.url,
    embedUrl: item.embedUrl,
    directMime: item.directMime,
    twitchChannel: item.twitchChannel,
    platformId: item.platformId,
    platformName,
    thumbnail: item.thumbnail,
    description: item.description,
    tags: item.tags,
    durationSeconds: item.durationSeconds,
    views: item.views,
    likes: item.likes,
    viewers: item.viewers,
    publishedAt: item.publishedAt,
    isLive: item.isLive,
  };
}

/**
 * The single, unified video player used everywhere — feed, search, Adult Mode,
 * any provider. When a video is clicked it opens as a full-screen overlay,
 * YouTube-style: the video is large and proportionate (16:9) on the left, and
 * the metadata (stats, description, tags) sits on the right. Click the
 * backdrop, press Esc, or tap the close button to dismiss. The same style is
 * used no matter where the video came from, so there is only one player style.
 */
export function VideoPlayer({ item, onOpenChange }: VideoPlayerProps) {
  const { activeProfile, openInMainframe } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const open = item !== null;
  const isNativeUpload = Boolean(item?.url.startsWith("native:"));
  const nativeVideo = isNativeUpload && item ? getNativeVideo(item.url.slice("native:".length)) ?? null : null;
  const platform = item ? resolvePlatformBadge(item.platformId) : undefined;

  // Record the watch in this profile's history (mode-scoped) when a video opens.
  useEffect(() => {
    if (item) recordWatch(activeProfile.id, item, 0, mode);
  }, [item, activeProfile.id, mode]);

  // Lock body scroll and support Esc-to-close while the player is open.
  useEffect(() => {
    if (!open || isNativeUpload) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, isNativeUpload, onOpenChange]);

  if (isNativeUpload) {
    return <NativeVideoPlayer video={nativeVideo} onOpenChange={onOpenChange} />;
  }

  if (!item || !platform) return null;

  const playable = toPlayable(item, platform.name);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={() => onOpenChange(false)}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/95 p-3 sm:p-4 lg:p-6"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex w-full max-w-7xl flex-col gap-4 overflow-hidden rounded-2xl bg-card shadow-2xl lg:flex-row"
      >
        {/* Left: title + large, proportionate video */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 lg:gap-4">
          <div className="flex items-start justify-between gap-3 px-1">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-2">
                <Badge
                  className="border-0 gap-1.5 font-semibold"
                  style={{ backgroundColor: `${platform.color}22`, color: platform.color }}
                >
                  <span
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: platform.color }}
                    aria-hidden="true"
                  />
                  {platform.name}
                </Badge>
              </div>
              <h2 className="line-clamp-2 text-base font-semibold text-foreground sm:text-lg">
                {item.title}
              </h2>
              <p className="truncate text-xs text-muted-foreground">{item.creator}</p>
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

          <div className="relative w-full overflow-hidden rounded-xl border border-border bg-black">
            <div className="aspect-video w-full">
              <VideoStage video={playable} />
            </div>
          </div>

          <div className="flex items-center justify-end px-1">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => openInMainframe(item.url, item.title)}
            >
              <Globe className="size-3.5" />
              Open in app browser
            </Button>
          </div>
        </div>

        {/* Right: metadata / details (YouTube-style sidebar) */}
        <div className="flex w-full flex-col gap-3 overflow-auto border-t border-border p-4 lg:w-80 lg:shrink-0 lg:border-l lg:border-t-0">
          <VideoDetails video={playable} />
        </div>
      </div>
    </div>
  );
}
