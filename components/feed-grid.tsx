"use client";

import { useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { VideoPlayer } from "@/components/video-player";
import { SourceChips, describeSourceGaps, summarizeSources } from "@/components/source-chips";
import { VideoCard } from "@/components/video-card";
import { useFeed } from "@/hooks/use-feed";
import { Pagination } from "@/components/omnvid/search-view";
import type { FeedFilter, MediaItem } from "@/lib/aggregator/types";
import { cn } from "@/lib/utils";
import { isChannelBlocked } from "@/lib/channel-moderation";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { getActiveMode } from "@/lib/adult-mode";

const PAGE_SIZE = 48;

function useBlockedChannelVersion() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const sync = () => setVersion((current) => current + 1);
    window.addEventListener("omnivid:channel-moderation-changed", sync);
    return () => window.removeEventListener("omnivid:channel-moderation-changed", sync);
  }, []);
  return version;
}

interface FeedGridProps {
  countryCode: string;
  filter: FeedFilter;
  platformId?: string;
  /**
   * Optional pre-fetched items. When provided, FeedGrid renders them
   * directly (no internal fetch/source chips) — used for saved/recommended
   * lists and browse views.
   */
  items?: MediaItem[];
  loading?: boolean;
  error?: Error | null;
}

function FeedSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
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

/** Renders a pre-fetched list of media items without any network fetch. */
export function StaticFeedGrid({
  items,
  loading,
  error,
}: {
  items: MediaItem[];
  loading?: boolean;
  error?: Error | null;
}) {
  const { activeProfile } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  useBlockedChannelVersion();
  const visibleItems = items.filter((item) => !isChannelBlocked(item.creator, mode));

  if (error && items.length === 0) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 py-10 text-center">
        <AlertCircle className="size-8 text-destructive/60" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">Could not load this list</p>
        <p className="text-xs text-muted-foreground">{error.message}</p>
      </div>
    );
  }

  if ((loading ?? false) && items.length === 0) return <FeedSkeleton />;

  if (visibleItems.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{items.length ? "Videos from blocked channels are hidden. No other videos are available in this view." : "No videos in this view."}</p>;
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {visibleItems.map((item) => (
        <li key={item.id}>
          <VideoCard item={item} onPlay={setSelected} />
        </li>
      ))}
      <VideoPlayer item={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </ul>
  );
}

export function FeedGrid({
  countryCode,
  filter,
  platformId,
  items: externalItems,
  loading: externalLoading,
  error: externalError,
}: FeedGridProps) {
  const { activeProfile } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [page, setPage] = useState(1);
  useBlockedChannelVersion();

  const { data, error, isLoading, isValidating, refresh } = useFeed({
    filter,
    country: countryCode,
    platform: platformId,
  });

  const sources = data?.sources ?? [];
  const items = data?.items ?? [];
  const visible = (sourceId ? items.filter((item) => item.platformId === sourceId) : items)
    .filter((item) => !isChannelBlocked(item.creator, mode));

  // Pagination — same pattern as search results: numbered pages at the bottom.
  const total = externalItems !== undefined ? externalItems.length : visible.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // Reset to page 1 when the item set changes (new fetch, source filter change).
  useEffect(() => {
    setPage(1);
  }, [total, sourceId]);
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;

  // When pre-fetched items are provided, render them without fetching.
  if (externalItems !== undefined) {
    return (
      <StaticFeedGrid
        items={externalItems}
        loading={externalLoading}
        error={externalError}
      />
    );
  }

  const pagedItems = visible.slice(startIndex, startIndex + PAGE_SIZE);

  return (
    <div className="flex flex-col gap-4" id="feed-grid-top">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{data ? summarizeSources(sources) : "Loading sources"}</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="gap-1"
          onClick={() => refresh()}
          disabled={isValidating}
          aria-label="Refresh feed"
        >
          <RefreshCw className={cn("size-4", isValidating && "animate-spin")} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <SourceChips sources={sources} activeId={sourceId} onSelect={setSourceId} />

      {error && items.length === 0 ? (
        <div role="alert" className="flex flex-col items-center gap-3 py-10 text-center">
          <AlertCircle className="size-8 text-destructive/60" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">Could not load this feed</p>
          <p className="text-xs text-muted-foreground">{error.message}</p>
          <Button variant="outline" size="sm" onClick={() => refresh()}>
            Try again
          </Button>
        </div>
      ) : isLoading && !data ? (
        <FeedSkeleton />
      ) : visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {describeSourceGaps(sources) ?? "No videos returned for this view right now."}
        </p>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {pagedItems.map((item) => (
              <li key={item.id}>
                <VideoCard item={item} onPlay={setSelected} />
              </li>
            ))}
          </ul>
          {totalPages > 1 && (
            <div className="flex flex-col items-center gap-2 pt-4">
              <Pagination
                page={currentPage}
                totalPages={totalPages}
                onChange={(p) => {
                  setPage(p);
                  document.getElementById("feed-grid-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              />
              <p className="text-xs text-muted-foreground">
                Page {currentPage} of {totalPages} · {PAGE_SIZE} per page
              </p>
            </div>
          )}
        </>
      )}

      <VideoPlayer item={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </div>
  );
}
