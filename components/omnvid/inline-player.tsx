"use client";

import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCount, resolvePlatformBadge } from "@/lib/media";
import { readableColor } from "@/lib/platforms";
import { VideoStage, type PlayableVideo } from "@/components/omnvid/video-stage";
import { VideoDetails } from "@/components/omnvid/video-details";

interface InlinePlayerProps {
  video: PlayableVideo;
  onBack: () => void;
}

/** Expanded, in-page video player shown when a search result is selected. */
export function InlinePlayer({ video, onBack }: InlinePlayerProps) {
  const platform = video.platformId ? resolvePlatformBadge(video.platformId) : undefined;

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-start gap-3 border-b border-border bg-card/50 px-4 py-3">
        <Button
          variant="ghost"
          size="icon"
          className="size-9 shrink-0 text-muted-foreground hover:text-foreground"
          onClick={onBack}
          aria-label="Back to results"
        >
          <ArrowLeft className="size-5" />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="line-clamp-2 text-base font-semibold text-foreground">{video.title}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {video.creator ? `${video.creator}` : ""}
            {video.creator && platform ? " · " : ""}
            {platform ? platform.name : "Custom video"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {platform && (
            <Badge
              variant="secondary"
              className="gap-1.5 text-[10px]"
              style={{ color: readableColor(platform.color) }}
            >
              <span
                className="size-1.5 rounded-full"
                style={{ backgroundColor: platform.color }}
                aria-hidden="true"
              />
              {platform.name}
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            onClick={() => window.open(video.url, "_blank", "noopener,noreferrer")}
          >
            <ExternalLink className="size-3.5" />
            Open on platform
          </Button>
        </div>
      </div>

      {/* Player body */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex w-full items-center justify-center bg-muted p-4">
          <div className="relative aspect-video h-[48vh] max-w-full overflow-hidden rounded-2xl border border-border">
            <VideoStage video={video} />
          </div>
        </div>

        {/* Details */}
        <div className="flex flex-1 flex-col gap-3 overflow-auto p-4">
          <p className="text-xs text-muted-foreground">
            {video.embedUrl || video.twitchChannel
              ? "Playing in OmniVid's built-in player via the provider's embed."
              : video.url.match(/\.(mp4|webm|ogg|m4v|mov|mkv)(\?|#)?$/i)
                ? "Playing in OmniVid's built-in player from the uploaded/direct video file."
                : "Playback is handled by the provider."}
          </p>
          {video.thumbnail && (
            <img src={video.thumbnail} alt="" className="w-full rounded-lg border border-border" />
          )}
          <VideoDetails video={video} />
          {video.isLive && video.viewers !== undefined && (
            <p className="text-xs text-destructive">
              Live now · {formatCount(video.viewers)} watching
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
