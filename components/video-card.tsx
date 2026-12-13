"use client";

import { useState } from "react";
import { Clock, Globe, Eye, Radio, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { MediaItem } from "@/lib/aggregator/types";
import { canEmbed, formatAgo, formatCount, formatDuration, resolvePlatformBadge } from "@/lib/media";
import { readableColor } from "@/lib/platforms";
import { useOmnvid } from "@/hooks/use-omnvid-state";

interface VideoCardProps {
  item: MediaItem;
  onPlay: (item: MediaItem) => void;
  /** Optional action controls rendered in the card footer (e.g. save menu). */
  actions?: React.ReactNode;
  /** Compact density for dense grids (e.g. search) — tighter, more square cards. */
  compact?: boolean;
}

export function VideoCard({ item, onPlay, actions, compact }: VideoCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const { openInMainframe } = useOmnvid();
  const platform = resolvePlatformBadge(item.platformId);
  const embeddable = canEmbed(item);
  const showImage = Boolean(item.thumbnail) && !imageFailed;
  const labelColor = platform ? readableColor(platform.color) : undefined;
  const audienceText = item.isLive
    ? `${formatCount(item.viewers)} watching`
    : item.views !== undefined
      ? `${formatCount(item.views)} views`
      : "";

  const titleClass = compact ? "line-clamp-1 text-xs" : "line-clamp-2 text-sm";
  const bodyClass = compact ? "p-2.5" : "p-3";
  const creatorClass = compact ? "text-[10px]" : "text-xs";
  const metaClass = compact ? "mt-1 gap-2 text-[10px]" : "mt-2 gap-3 text-[11px]";
  const tagClass = compact ? "mt-1.5 text-[9px]" : "mt-2 text-[11px]";
  const visibleTags = (item.tags ?? []).filter(Boolean).slice(0, compact ? 3 : 5);

  // Embeddable videos open the built-in player. Videos that can't be embedded
  // (e.g. Dailymotion without a Player ID, which 403s on embed) open in the
  // mainframe's in-app browser so they actually play in-app instead of in a
  // new tab.
  const activate = () => {
    if (embeddable) onPlay(item);
    else openInMainframe(item.url, item.title);
  };

  return (
    <article className="group h-full overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40">
      <button
        type="button"
        onClick={activate}
        aria-label={`${embeddable ? "Play" : "Open in app browser"}: ${item.title}`}
        className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="relative block aspect-video overflow-hidden bg-muted">
          {showImage ? (
            <img
              src={item.thumbnail}
              alt=""
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <span
              className="absolute inset-0 flex items-center justify-center text-2xl font-bold"
              style={{ color: labelColor }}
              aria-hidden="true"
            >
              {platform?.icon}
            </span>
          )}
          <Badge
            className="absolute left-2 top-2 border-0 text-[10px] font-bold backdrop-blur-sm"
            style={{
              backgroundColor: platform ? `${platform.color}33` : undefined,
              color: labelColor,
            }}
          >
            {platform?.name ?? item.platformId}
          </Badge>
          {item.pricing === "paid" && (
            <Badge className="absolute right-2 top-2 border-0 bg-amber-500/90 text-[10px] font-bold text-white backdrop-blur-sm">
              Paid
            </Badge>
          )}
          <span className="absolute bottom-2 right-2 flex items-center gap-1.5">
            {item.isLive ? (
              <Badge className="gap-1 border-0 bg-destructive text-[10px] font-bold text-destructive-foreground">
                <Radio className="size-2.5" aria-hidden="true" />
                LIVE
              </Badge>
            ) : (
              formatDuration(item.durationSeconds) && (
                <span className="rounded-md bg-background/85 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                  {formatDuration(item.durationSeconds)}
                </span>
              )
            )}
          </span>
          {!embeddable && (
            <span
              className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-background/85 text-foreground"
              title="Opens in the in-app browser"
            >
              <Globe className="size-3" aria-hidden="true" />
            </span>
          )}
        </span>

        <span className={`block ${bodyClass}`}>
          <span className={`block font-medium leading-snug text-foreground transition-colors group-hover:text-primary ${titleClass}`}>
            {item.title}
          </span>
          <span className={`mt-1 block truncate text-muted-foreground ${creatorClass}`}>{item.creator}</span>
          <span className={`mt-1 flex items-center text-muted-foreground ${metaClass}`}>
            {audienceText && (
              <span className="flex items-center gap-1">
                <Eye className="size-3" aria-hidden="true" />
                {audienceText}
              </span>
            )}
            {item.publishedAt && !item.isLive && (
              <span className={`flex items-center gap-1 ${audienceText ? "ml-auto" : ""}`}>
                <Clock className="size-3" aria-hidden="true" />
                {formatAgo(item.publishedAt)}
              </span>
            )}
          </span>
          {visibleTags.length > 0 && (
            <span className={`mt-1 flex items-center gap-1 text-muted-foreground ${tagClass}`}>
              <Tag className="size-3 shrink-0" aria-hidden="true" />
              {visibleTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded bg-muted/70 px-1 py-0.5 leading-tight"
                >
                  {tag}
                </span>
              ))}
            </span>
          )}
          {item.note && (
            <span className="mt-2 flex items-start gap-1 text-[10px] leading-snug text-muted-foreground">
              <Globe className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
              <span className="line-clamp-2">{item.note}</span>
            </span>
          )}
          {actions && <div className="mt-2 flex justify-end">{actions}</div>}
        </span>
      </button>
    </article>
  );
}
