"use client";

import { useState } from "react";
import { AlertCircle, Clock, Flame, RefreshCw, TrendingUp, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PlayerDialog } from "@/components/player-dialog";
import { SourceChips, describeSourceGaps, summarizeSources } from "@/components/source-chips";
import { VideoCard } from "@/components/video-card";
import { useFeed } from "@/hooks/use-feed";
import type { FeedFilter, MediaItem } from "@/lib/aggregator/types";
import { getCountry } from "@/lib/countries";
import { cn } from "@/lib/utils";

const FEED_TABS: { value: FeedFilter; label: string; icon: LucideIcon }[] = [
  { value: "trending", label: "Top Picks", icon: TrendingUp },
  { value: "latest", label: "Latest", icon: Clock },
  { value: "popular", label: "Most Viewed", icon: Flame },
];

interface MainFeedProps {
  country: string;
  platformId?: string;
}

function FeedSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-xl border border-border bg-card">
          <Skeleton className="aspect-video w-full" />
          <div className="space-y-2 p-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MainFeed({ country, platformId }: MainFeedProps) {
  const [filter, setFilter] = useState<FeedFilter>("trending");
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const { data, error, isLoading, isValidating, refresh } = useFeed({
    filter,
    country,
    platform: platformId,
  });

  const sources = data?.sources ?? [];
  const items = data?.items ?? [];
  const visible = sourceId ? items.filter((item) => item.platformId === sourceId) : items;

  return (
    <div className="flex flex-col gap-5 p-4 lg:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-foreground">
            {platformId ? "Platform feed" : "Video feed"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {getCountry(country).name} · {data ? summarizeSources(sources) : "Loading sources"}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => refresh()}
          disabled={isValidating}
          aria-label="Refresh feed"
        >
          <RefreshCw className={cn("size-4", isValidating && "animate-spin")} />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort videos">
        {FEED_TABS.map((tab) => (
          <Button
            key={tab.value}
            type="button"
            size="sm"
            variant={filter === tab.value ? "default" : "outline"}
            className="gap-1.5"
            aria-pressed={filter === tab.value}
            onClick={() => {
              setFilter(tab.value);
              setSourceId(null);
            }}
          >
            <tab.icon className="size-3.5" aria-hidden="true" />
            {tab.label}
          </Button>
        ))}
      </div>

      {!platformId && <SourceChips sources={sources} activeId={sourceId} onSelect={setSourceId} />}

      {error && items.length === 0 ? (
        <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
          <AlertCircle className="size-10 text-destructive/60" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">Could not load this feed</p>
          <p className="text-xs text-muted-foreground">{error.message}</p>
          <Button variant="outline" size="sm" onClick={() => refresh()}>
            Try again
          </Button>
        </div>
      ) : isLoading && !data ? (
        <FeedSkeleton />
      ) : visible.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          {describeSourceGaps(sources) ?? "No videos returned for this filter right now."}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((item) => (
            <li key={item.id}>
              <VideoCard item={item} onPlay={setSelected} />
            </li>
          ))}
        </ul>
      )}

      <PlayerDialog item={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </div>
  );
}
