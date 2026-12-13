"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useFeed } from "@/hooks/use-feed";
import { VideoStage } from "@/components/omnvid/video-stage";
import { formatCount } from "@/lib/media";
import { platformById } from "@/lib/platforms";
import { cn } from "@/lib/utils";
import type { MediaItem } from "@/lib/aggregator/types";

interface ShortsSectionProps {
  country: string;
}

export function ShortsSection({ country }: ShortsSectionProps) {
  const shortsFeed = useFeed({ filter: "shorts", country });
  const trendingFeed = useFeed({ filter: "trending", country });
  const [providerIndex, setProviderIndex] = useState(0);
  const [videoIndex, setVideoIndex] = useState(0);

  // Combine the dedicated shorts feed with short-form (≤60s) items from the
  // trending feed, so there is always a healthy pool of vertical videos.
  const combined = useMemo(() => {
    const seen = new Set<string>();
    const list: MediaItem[] = [];
    const push = (item?: MediaItem) => {
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        list.push(item);
      }
    };
    (shortsFeed.data?.items ?? []).forEach(push);
    (trendingFeed.data?.items ?? [])
      .filter((item) => item.kind === "short")
      .forEach(push);
    return list;
  }, [shortsFeed.data, trendingFeed.data]);

  // Group combined shorts by provider, preserving first-seen order.
  const providers = useMemo(() => {
    const map = new Map<string, MediaItem[]>();
    for (const item of combined) {
      const arr = map.get(item.platformId);
      if (arr) arr.push(item);
      else map.set(item.platformId, [item]);
    }
    return [...map.entries()].map(([id, items]) => ({ id, items }));
  }, [combined]);

  // Reset selection when the country changes.
  useEffect(() => {
    setProviderIndex(0);
    setVideoIndex(0);
  }, [country]);

  const provider = providers[providerIndex] ?? providers[0];
  const videos = provider?.items ?? [];
  const currentIndex = Math.min(videoIndex, Math.max(videos.length - 1, 0));
  const current = videos[currentIndex];
  const platform = current ? platformById(current.platformId) : undefined;

  const loading =
    (shortsFeed.isLoading && !shortsFeed.data) || (trendingFeed.isLoading && !trendingFeed.data);
  const error = shortsFeed.error ?? trendingFeed.error;
  const refreshing = shortsFeed.isValidating || trendingFeed.isValidating;

  const refresh = () => {
    shortsFeed.refresh();
    trendingFeed.refresh();
  };

  // Up / Down navigate videos within the current provider.
  const stepVideo = (delta: number) => {
    if (videos.length === 0) return;
    setVideoIndex((i) => Math.min(Math.max(i + delta, 0), videos.length - 1));
  };

  // Left / Right switch between providers.
  const stepProvider = (delta: number) => {
    if (providers.length === 0) return;
    setProviderIndex((i) => (i + delta + providers.length) % providers.length);
    setVideoIndex(0);
  };

  // Keyboard navigation: Up/Down = prev/next video; Left/Right = prev/next provider.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      switch (event.key) {
        case "ArrowUp":
          event.preventDefault();
          stepVideo(-1);
          break;
        case "ArrowDown":
          event.preventDefault();
          stepVideo(1);
          break;
        case "ArrowLeft":
          event.preventDefault();
          stepProvider(-1);
          break;
        case "ArrowRight":
          event.preventDefault();
          stepProvider(1);
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [videos.length, providers.length]);

  const playable = current
    ? {
        id: current.id,
        title: current.title,
        creator: current.creator,
        url: current.url,
        embedUrl: current.embedUrl,
        twitchChannel: current.twitchChannel,
        platformId: current.platformId,
        platformName: platform?.name,
        thumbnail: current.thumbnail,
      }
    : null;

  return (
    <section aria-label="Short videos" className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            {providers.map((p, position) => (
              <Button
                key={p.id}
                type="button"
                variant={position === providerIndex ? "default" : "ghost"}
                size="sm"
                className="h-8 gap-1.5"
                onClick={() => {
                  setProviderIndex(position);
                  setVideoIndex(0);
                }}
              >
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: platformById(p.id)?.color }}
                  aria-hidden="true"
                />
                {platformById(p.id)?.name ?? p.id}
              </Button>
            ))}
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="gap-1"
          onClick={refresh}
          disabled={refreshing}
          aria-label="Refresh shorts"
        >
          <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
          Refresh
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-4">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => stepVideo(-1)}
          disabled={videos.length < 2}
          aria-label="Previous short"
        >
          <ChevronUp className="size-5" />
        </Button>

        <div className="flex items-center gap-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => stepProvider(-1)}
            disabled={providers.length < 2}
            aria-label="Previous provider"
          >
            <ChevronLeft className="size-5" />
          </Button>

          <div className="relative mx-auto aspect-[9/16] h-[min(60vh,560px)] max-w-full overflow-hidden rounded-2xl border border-border bg-card">
            {loading ? (
              <Skeleton className="size-full" />
            ) : playable ? (
              <VideoStage video={playable} />
            ) : (
              <div
                role={error ? "alert" : undefined}
                className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground"
              >
                {error?.message ?? "No shorts available right now."}
                {current?.url && (
                  <Button asChild className="gap-2">
                    <a href={current.url} target="_blank" rel="noopener noreferrer">
                      Watch on {platform?.name ?? "platform"}
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </a>
                  </Button>
                )}
              </div>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => stepProvider(1)}
            disabled={providers.length < 2}
            aria-label="Next provider"
          >
            <ChevronRight className="size-5" />
          </Button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => stepVideo(1)}
          disabled={videos.length < 2}
          aria-label="Next short"
        >
          <ChevronDown className="size-5" />
        </Button>
      </div>

      {current && (
        <div className="border-t border-border">
          <p className="truncate px-4 pt-3 text-sm font-medium text-foreground">{current.title}</p>
          <p className="px-4 text-xs text-muted-foreground">
            {current.creator}
            {current.views !== undefined ? ` · ${formatCount(current.views)} views` : ""}
            {` · ${platform?.name ?? ""} · ${currentIndex + 1} of ${videos.length}`}
          </p>
          <ScrollArea className="w-full">
            <ul className="flex gap-2 p-3">
              {videos.map((short, position) => (
                <li key={short.id}>
                  <button
                    type="button"
                    onClick={() => setVideoIndex(position)}
                    aria-pressed={position === currentIndex}
                    className={cn(
                      "w-40 rounded-lg border px-3 py-2 text-left transition-colors",
                      position === currentIndex
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card hover:border-primary/40",
                    )}
                  >
                    <span className="line-clamp-2 block text-xs font-medium text-foreground">
                      {short.title}
                    </span>
                    <span className="mt-1 block truncate text-[10px] text-muted-foreground">
                      {short.creator}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>
      )}
    </section>
  );
}
