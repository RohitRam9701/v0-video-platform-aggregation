"use client";

import { Badge } from "@/components/ui/badge";
import { Clock, Eye, ThumbsUp } from "lucide-react";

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
}: VideoCardProps) {
  const gradients = [
    "from-[#1a1a3e] to-[#0d0d2b]",
    "from-[#1e2a1e] to-[#0d1a0d]",
    "from-[#2a1a1a] to-[#1a0d0d]",
    "from-[#1a2a2a] to-[#0d1a1a]",
    "from-[#2a2a1a] to-[#1a1a0d]",
    "from-[#1a1a2a] to-[#10101a]",
    "from-[#2a1a2a] to-[#1a0d1a]",
    "from-[#1e1e2e] to-[#12121e]",
  ];

  return (
    <article className="group cursor-pointer overflow-hidden rounded-xl border border-border bg-card transition-all duration-300 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
      <div
        className={`relative aspect-video bg-gradient-to-br ${gradients[thumbnail % gradients.length]} overflow-hidden`}
      >
        {/* Simulated thumbnail with abstract visuals */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="size-16 rounded-full opacity-20 blur-2xl"
            style={{ backgroundColor: platformColor }}
          />
          <div className="absolute flex size-12 items-center justify-center rounded-full bg-foreground/10 backdrop-blur-sm transition-transform group-hover:scale-110">
            <div className="size-0 border-y-[8px] border-l-[14px] border-y-transparent border-l-foreground/80 ml-1" />
          </div>
        </div>

        {/* Duration badge */}
        <div className="absolute bottom-2 right-2 rounded bg-background/80 px-1.5 py-0.5 text-xs font-medium text-foreground backdrop-blur-sm">
          {duration}
        </div>

        {/* Platform badge */}
        <div className="absolute left-2 top-2">
          <Badge
            className="border-0 text-[10px] font-bold"
            style={{
              backgroundColor: platformColor + "30",
              color: platformColor === "#010101" || platformColor === "#000000" || platformColor === "#252525" ? "#888" : platformColor,
            }}
          >
            {platformIcon} {platform}
          </Badge>
        </div>
      </div>

      <div className="p-3">
        <h3 className="mb-1.5 line-clamp-2 text-sm font-medium leading-snug text-foreground">
          {title}
        </h3>
        <p className="mb-2 text-xs text-muted-foreground">{channel}</p>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Eye className="size-3" />
            {views}
          </span>
          <span className="flex items-center gap-1">
            <ThumbsUp className="size-3" />
            {likes}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="size-3" />
            {timeAgo}
          </span>
        </div>
      </div>
    </article>
  );
}
