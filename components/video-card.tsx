"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Clock, Eye, ThumbsUp, Radio, ExternalLink } from "lucide-react";

interface VideoCardProps {
  title: string;
  channel: string;
  platform: string;
  platformColor: string;
  platformIcon: string;
  views: string;
  duration: string;
  likes: string;
  thumbnail: number;
  timeAgo: string;
  /** Real thumbnail image URL */
  thumbnailUrl?: string;
  /** URL to watch the video on its platform */
  videoUrl?: string;
}

export function VideoCard({
  title,
  channel,
  platform,
  platformColor,
  platformIcon,
  views,
  duration,
  likes,
  thumbnail,
  timeAgo,
  thumbnailUrl,
  videoUrl,
}: VideoCardProps) {
  const isLive = duration === "LIVE";
  const [imgError, setImgError] = useState(false);

  const gradients = [
    "from-[#0f1923] to-[#0a1015]",
    "from-[#0f1f0f] to-[#0a150a]",
    "from-[#1f0f0f] to-[#150a0a]",
    "from-[#0f1f1f] to-[#0a1515]",
    "from-[#1f1f0f] to-[#15150a]",
    "from-[#0f0f1f] to-[#0a0a15]",
    "from-[#1f0f1f] to-[#150a15]",
    "from-[#131320] to-[#0d0d18]",
  ];

  const showRealThumb = thumbnailUrl && !imgError;

  const handleClick = () => {
    if (videoUrl) {
      window.open(videoUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <article
      className="group cursor-pointer overflow-hidden rounded-xl border border-border bg-card platform-card-hover"
      onClick={handleClick}
      role={videoUrl ? "link" : undefined}
    >
      <div
        className={`relative aspect-video bg-gradient-to-br ${gradients[thumbnail % gradients.length]} overflow-hidden`}
      >
        {/* Real thumbnail image */}
        {showRealThumb && (
          <img
            src={thumbnailUrl}
            alt={title}
            className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        )}

        {/* Fallback glow when no real thumbnail */}
        {!showRealThumb && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div
              className="size-24 rounded-full opacity-15 blur-3xl transition-all duration-500 group-hover:opacity-25 group-hover:blur-2xl"
              style={{ backgroundColor: platformColor }}
            />
          </div>
        )}

        {/* Play button overlay */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-foreground/10 backdrop-blur-sm transition-all group-hover:scale-110 group-hover:bg-foreground/15">
            <div className="size-0 border-y-[7px] border-l-[12px] border-y-transparent border-l-foreground/80 ml-0.5" />
          </div>
        </div>

        {/* Duration badge */}
        <div className="absolute bottom-2 right-2">
          {isLive ? (
            <Badge className="bg-destructive text-destructive-foreground border-0 text-[10px] font-bold gap-1">
              <Radio className="size-2.5 animate-pulse" />
              LIVE
            </Badge>
          ) : (
            <span className="rounded-md bg-background/80 px-1.5 py-0.5 text-[11px] font-medium text-foreground backdrop-blur-sm">
              {duration}
            </span>
          )}
        </div>

        {/* Platform badge */}
        <div className="absolute left-2 top-2">
          <Badge
            className="border-0 text-[10px] font-bold backdrop-blur-sm"
            style={{
              backgroundColor: platformColor + "30",
              color:
                platformColor === "#010101" ||
                platformColor === "#000000" ||
                platformColor === "#252525"
                  ? "#888"
                  : platformColor,
            }}
          >
            {platformIcon} {platform}
          </Badge>
        </div>

        {/* External link indicator */}
        {videoUrl && (
          <div className="absolute right-2 top-2 opacity-0 transition-opacity group-hover:opacity-100">
            <div className="flex size-6 items-center justify-center rounded-full bg-background/60 backdrop-blur-sm">
              <ExternalLink className="size-3 text-foreground" />
            </div>
          </div>
        )}

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-primary/0 transition-colors group-hover:bg-primary/5" />
      </div>

      <div className="p-3">
        <h3 className="mb-1.5 line-clamp-2 text-sm font-medium leading-snug text-foreground group-hover:text-primary transition-colors">
          {title}
        </h3>
        <p className="mb-2 text-xs text-muted-foreground">{channel}</p>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Eye className="size-3" />
            {views}
          </span>
          <span className="flex items-center gap-1">
            <ThumbsUp className="size-3" />
            {likes}
          </span>
          <span className="ml-auto flex items-center gap-1">
            <Clock className="size-3" />
            {timeAgo}
          </span>
        </div>
      </div>
    </article>
  );
}
