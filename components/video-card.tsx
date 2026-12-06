"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Clock, Eye, ThumbsUp, Radio } from "lucide-react";
import { platformById } from "@/lib/platforms";
import { usePlayer } from "@/components/player-provider";
import type { Video } from "@/lib/providers/types";
import { cn } from "@/lib/utils";

interface VideoCardProps {
  video: Video;
  /** Compact 9:16 card used for Shorts */
  vertical?: boolean;
}

export function VideoCard({ video, vertical }: VideoCardProps) {
  const { play } = usePlayer();
  const [imgError, setImgError] = useState(false);
  const platform = platformById.get(video.platformId);
  const color = platform?.color ?? "#888888";
  const isLive = video.duration === "LIVE" || video.isLive;
  const showThumb = video.thumbnail && !imgError;
  const darkColor = ["#010101", "#000000", "#252525", "#1D1D1B"].includes(color);

  return (
    <article
      className="group cursor-pointer overflow-hidden rounded-xl border border-border bg-card platform-card-hover focus-visible:ring-2 focus-visible:ring-primary"
      role="button"
      tabIndex={0}
      aria-label={`Play ${video.title}`}
      onClick={() => play(video)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          play(video);
        }
      }}
    >
      <div className={cn("relative overflow-hidden bg-muted", vertical ? "aspect-[9/16]" : "aspect-video")}>
        {showThumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={video.thumbnail}
            alt=""
            className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="size-24 rounded-full opacity-20 blur-3xl" style={{ backgroundColor: color }} />
          </div>
        )}

        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm transition-all group-hover:scale-110">
            <div className="ml-0.5 size-0 border-y-[7px] border-l-[12px] border-y-transparent border-l-white/90" />
          </div>
        </div>

        <div className="absolute bottom-2 right-2">
          {isLive ? (
            <Badge className="gap-1 border-0 bg-destructive text-[10px] font-bold text-destructive-foreground">
              <Radio className="size-2.5 animate-pulse" />
              LIVE
            </Badge>
          ) : (
            video.duration && (
              <span className="rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
                {video.duration}
              </span>
            )
          )}
        </div>

        {platform && (
          <div className="absolute left-2 top-2">
            <Badge
              className="border-0 text-[10px] font-bold backdrop-blur-sm"
              style={{ backgroundColor: color + "30", color: darkColor ? "#bbb" : color }}
            >
              {platform.icon} {platform.name}
            </Badge>
          </div>
        )}
      </div>

      <div className="p-3">
        <h3 className="mb-1.5 line-clamp-2 text-sm font-medium leading-snug text-foreground transition-colors group-hover:text-primary">
          {video.title}
        </h3>
        <p className="mb-2 truncate text-xs text-muted-foreground">{video.channel}</p>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Eye className="size-3" />
            {video.views}
          </span>
          {!vertical && video.likes !== "0" && (
            <span className="flex items-center gap-1">
              <ThumbsUp className="size-3" />
              {video.likes}
            </span>
          )}
          {video.timeAgo && (
            <span className="ml-auto flex items-center gap-1">
              <Clock className="size-3" />
              {video.timeAgo}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
