"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VideoCard } from "@/components/video-card";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import { InlinePlayer } from "@/components/omnvid/inline-player";
import { useSearchFeed } from "@/hooks/use-feed";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { recordSearch } from "@/lib/library";
import { describeSourceGaps } from "@/components/source-chips";
import type { MediaItem } from "@/lib/aggregator/types";

const MIN_QUERY_LENGTH = 2;
/** Results per page. */
const PAGE_SIZE = 48;
/** Columns at each breakpoint; the first (largest) row shows 6 cards. */
const GRID_CLASS = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6";

interface SearchViewProps {
  initialQuery?: string;
  onQueryChange?: (query: string) => void;
}

/** Compact, windowed numeric pagination (prev / pages / next). */
function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  // Build a window of page numbers around the current page.
  const windowSize = 5;
  let start = Math.max(1, page - Math.floor(windowSize / 2));
  const end = Math.min(totalPages, start + windowSize - 1);
  start = Math.max(1, end - windowSize + 1);
  const pages: number[] = [];
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <nav className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Results pagination">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft className="size-4" />
        Prev
      </Button>
      {start > 1 && (
        <>
          <Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => onChange(1)}>
            1
          </Button>
          {start > 2 && <span className="px-1 text-sm text-muted-foreground">…</span>}
        </>
      )}
      {pages.map((p) => (
        <Button
          key={p}
          type="button"
          variant={p === page ? "default" : "ghost"}
          size="sm"
          className="h-8 min-w-8 px-2"
          onClick={() => onChange(p)}
          aria-current={p === page ? "page" : undefined}
        >
          {p}
        </Button>
      ))}
      {end < totalPages && (
        <>
          {end < totalPages - 1 && <span className="px-1 text-sm text-muted-foreground">…</span>}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8"
            onClick={() => onChange(totalPages)}
          >
            {totalPages}
          </Button>
        </>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
        <ChevronRight className="size-4" />
      </Button>
    </nav>
  );
}

export function SearchView({ initialQuery = "", onQueryChange }: SearchViewProps) {
  const { country, activeProfile } = useOmnvid();
  const [query, setQuery] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<MediaItem | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Keep the parent in sync with the current query.
  useEffect(() => {
    onQueryChange?.(query);
  }, [query, onQueryChange]);

  const trimmed = query.trim();
  const hasQuery = trimmed.length >= MIN_QUERY_LENGTH;
  const { data, error, isLoading } = useSearchFeed(trimmed, country);

  // Record search history for the active profile.
  useEffect(() => {
    if (trimmed.length >= MIN_QUERY_LENGTH) {
      recordSearch(activeProfile.id, trimmed);
    }
  }, [trimmed, activeProfile.id]);

  // Reset to the first page whenever the query changes or results refresh.
  useEffect(() => {
    setPage(1);
  }, [trimmed, data]);

  const items = data?.items ?? [];
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visible = items.slice(startIndex, startIndex + PAGE_SIZE);
  const liveSources = data?.sources.filter((source) => source.state === "ok").length ?? 0;

  const handlePageChange = (next: number) => {
    setPage(next);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleExpand = (item: MediaItem) => {
    setExpanded(item);
  };

  // Expanded in-page player.
  if (expanded) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <InlinePlayer
          video={{
            id: expanded.id,
            title: expanded.title,
            creator: expanded.creator,
            url: expanded.url,
            embedUrl: expanded.embedUrl,
            twitchChannel: expanded.twitchChannel,
            platformId: expanded.platformId,
            thumbnail: expanded.thumbnail,
            description: expanded.description,
            tags: expanded.tags,
            durationSeconds: expanded.durationSeconds,
            views: expanded.views,
            likes: expanded.likes,
            viewers: expanded.viewers,
            publishedAt: expanded.publishedAt,
            isLive: expanded.isLive,
          }}
          onBack={() => setExpanded(null)}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Persistent search bar */}
      <div className="border-b border-border bg-card/40 px-4 py-3">
        <div className="mx-auto flex max-w-4xl items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search videos across all platforms"
              aria-label="Search videos"
              autoFocus
              className="h-11 pl-9 pr-9"
            />
            {query && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-1/2 right-1 size-8 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setQuery("")}
                aria-label="Clear search"
              >
                <X className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-auto">
        <div ref={resultsRef} className="mx-auto flex max-w-7xl flex-col gap-4 p-4 lg:p-6">
          {!hasQuery ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <Search className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">Search all platforms</p>
              <p className="max-w-md text-xs text-muted-foreground">
                Type to search across every connected video platform. Results appear here in the
                main page — click any result to expand and play it in place.
              </p>
            </div>
          ) : error ? (
            <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
              <AlertCircle className="size-8 text-destructive/60" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">Search failed</p>
              <p className="text-xs text-destructive">{error.message}</p>
            </div>
          ) : isLoading && !data ? (
            <div className={`${GRID_CLASS} gap-4`}>
              {Array.from({ length: 12 }, (_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-xl border border-border bg-card"
                >
                  <div className="aspect-video w-full animate-pulse bg-muted" />
                  <div className="space-y-2 p-3">
                    <div className="h-4 w-full animate-pulse bg-muted" />
                    <div className="h-3 w-2/3 animate-pulse bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-muted-foreground">
                {describeSourceGaps(data?.sources ?? []) ?? "No results for this search."}
              </p>
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                {total} result{total > 1 ? "s" : ""} from {liveSources} live source
                {liveSources === 1 ? "" : "s"} · showing {visible.length} on this page · click a
                result to play in place
              </p>
              <ul className={`${GRID_CLASS} gap-4`}>
                {visible.map((item) => (
                  <li key={item.id}>
                    <VideoCard
                      item={item}
                      onPlay={handleExpand}
                      compact
                      actions={
                        <VideoActionsMenu
                          profile={activeProfile}
                          item={item}
                          onChange={() => {}}
                        />
                      }
                    />
                  </li>
                ))}
              </ul>
              <div className="flex flex-col items-center gap-3 pt-2">
                <Pagination
                  page={currentPage}
                  totalPages={totalPages}
                  onChange={handlePageChange}
                />
                <p className="text-xs text-muted-foreground">
                  Page {currentPage} of {totalPages} · {PAGE_SIZE} per page
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
