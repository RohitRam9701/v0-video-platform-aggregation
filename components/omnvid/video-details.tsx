"use client";

import { CalendarDays, Clock, Eye, Tag, ThumbsUp } from "lucide-react";
import { formatAgo, formatCount, formatDuration } from "@/lib/media";
import type { PlayableVideo } from "@/components/omnvid/video-stage";

/**
 * Renders a video's full metadata as a compact, readable detail panel: the
 * runtime, audience, publish date, synopsis and tags. Used by both the in-page
 * (search) player and the dialog player so the metadata is visible everywhere.
 */
export function VideoDetails({ video }: { video: PlayableVideo }) {
  const audience = video.isLive ? video.viewers : video.views;
  const stats = [
    video.durationSeconds ? (
      <span key="dur" className="flex items-center gap-1.5">
        <Clock className="size-3.5" aria-hidden="true" />
        {formatDuration(video.durationSeconds)}
      </span>
    ) : null,
    audience !== undefined ? (
      <span key="aud" className="flex items-center gap-1.5">
        <Eye className="size-3.5" aria-hidden="true" />
        {formatCount(audience)} {video.isLive ? "watching" : "views"}
      </span>
    ) : null,
    video.likes !== undefined ? (
      <span key="likes" className="flex items-center gap-1.5">
        <ThumbsUp className="size-3.5" aria-hidden="true" />
        {formatCount(video.likes)} likes
      </span>
    ) : null,
    video.publishedAt && !video.isLive ? (
      <span key="date" className="flex items-center gap-1.5">
        <CalendarDays className="size-3.5" aria-hidden="true" />
        {formatAgo(video.publishedAt)}
      </span>
    ) : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-3">
      {stats.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {stats}
        </div>
      )}
      {video.description && (
        <p className="line-clamp-4 whitespace-pre-line text-sm text-muted-foreground">
          {video.description}
        </p>
      )}
      {video.tags && video.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag className="size-3.5 text-muted-foreground" aria-hidden="true" />
          {video.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
