"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VideoCard } from "@/components/video-card";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import { VideoPlayer } from "@/components/video-player";
import { useSearchFeed } from "@/hooks/use-feed";
import { useAdultSearch } from "@/hooks/use-adult-feed";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { getActiveMode } from "@/lib/adult-mode";
import { recordSearch, listFollowed } from "@/lib/library";
import { nativeVideosToMediaItems } from "@/lib/native-videos";
import { describeSourceGaps } from "@/components/source-chips";
import type { MediaItem } from "@/lib/aggregator/types";
import { matchesUploadDate, type UploadDateFilter } from "@/lib/video-date-filter";

const MIN_QUERY_LENGTH = 2;

/** Search result filters. The user can narrow results by video type, or to
 *  channel / playlist matches. */
type SearchFilter = "all" | "long" | "short" | "live" | "channels" | "playlist";

const SEARCH_FILTERS: { value: SearchFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "long", label: "Long videos" },
  { value: "short", label: "Short videos" },
  { value: "live", label: "Live videos" },
  { value: "channels", label: "Channels" },
  { value: "playlist", label: "Playlist" },
];
/** Results per page. */
const PAGE_SIZE = 48;
/** Four video cards per row on desktop, with responsive tablet/mobile layouts. */
const GRID_CLASS = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

interface SearchViewProps {
  initialQuery?: string;
  onQueryChange?: (query: string) => void;
  /** When true, search adult sites via /api/adult/search instead of normal platforms. */
  adult?: boolean;
}

/** Compact, windowed numeric pagination (prev / pages / next).
 *  Exported so the feed grid can use the same pagination pattern. */
export function Pagination({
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

/** Sort options shared with the Browse mainframe (kept here to avoid a
    circular import with category-browse). */
export type SortOption = "trending" | "latest" | "popular" | "recommended" | "highly-rated";
/** Video types the inline search / browse nav can filter by. */
export type SearchVideoType =
  | "all"
  | "long"
  | "short"
  | "live"
  | "subscriptions"
  | "following"
  | "channels"
  | "playlist";
export type PricingFilter = "all" | "free" | "paid";

function publishedTime(item: MediaItem): number {
  return Date.parse(item.publishedAt ?? "") || 0;
}
function audience(item: MediaItem): number {
  return item.views ?? item.likes ?? 0;
}
function sortByOption(items: MediaItem[], sort: SortOption): MediaItem[] {
  if (sort === "latest") return [...items].sort((a, b) => publishedTime(b) - publishedTime(a));
  if (sort === "popular") return [...items].sort((a, b) => audience(b) - audience(a));
  return items;
}

/**
 * Inline search results rendered inside the Browse mainframe (no separate
 * page). Filtered by the active video-type tab, Free/Paid and the sort
 * option, with pagination and an in-place player — so searching never leaves
 * the mainframe.
 */
export function SearchResults({
  query,
  country,
  activeProfile,
  mode,
  filter,
  pricing,
  sort,
  videoColumns = 4,
  onVideoResultsChange,
  uploadDateFilter = "all",
  customDateStart = "",
  customDateEnd = "",
}: {
  query: string;
  country: string;
  activeProfile: ReturnType<typeof useOmnvid>["activeProfile"];
  mode: "normal" | "adult";
  filter: SearchVideoType;
  pricing: PricingFilter;
  sort: SortOption;
  videoColumns?: 3 | 4;
  onVideoResultsChange?: (items: MediaItem[], loading: boolean, error?: string) => void;
  uploadDateFilter?: UploadDateFilter;
  customDateStart?: string;
  customDateEnd?: string;
}) {
  const trimmed = query.trim();
  const hasQuery = trimmed.length >= MIN_QUERY_LENGTH;
  const adultSearch = useAdultSearch(trimmed, mode === "adult", country);
  const normalSearch = useSearchFeed(trimmed, country, undefined, mode !== "adult");
  const { data, error, isLoading } = mode === "adult" ? adultSearch : normalSearch;

  // Merge this mode's uploaded videos (matched by title / creator / tags)
  // into the results so the user's own free/paid uploads appear in search.
  const nativeItems = useMemo(
    () =>
      nativeVideosToMediaItems(activeProfile.id, mode).filter((item) => {
        const hay = `${item.title} ${item.creator} ${(item.tags ?? []).join(" ")}`.toLowerCase();
        return hay.includes(trimmed.toLowerCase());
      }),
    [activeProfile.id, mode, trimmed],
  );

  // Record search history for the active profile.
  useEffect(() => {
    if (trimmed.length >= MIN_QUERY_LENGTH) {
      recordSearch(activeProfile.id, trimmed, mode);
    }
  }, [trimmed, activeProfile.id, mode]);

  const followed = useMemo(() => listFollowed(activeProfile.id, mode), [activeProfile.id, mode]);
  const followedSet = useMemo(() => new Set(followed), [followed]);

  const items = useMemo(() => [...nativeItems, ...(data?.items ?? [])], [nativeItems, data?.items]);

  // Apply the video-type filter and the Free / Paid filter.
  const filtered = useMemo(() => {
    const priced =
      pricing === "all" ? items : pricing === "paid"
        ? items.filter((i) => i.pricing === "paid")
        : items.filter((i) => i.pricing !== "paid");
    const dated = priced.filter((item) => matchesUploadDate(
      item.publishedAt,
      uploadDateFilter,
      customDateStart,
      customDateEnd,
    ));
    if (!hasQuery) return dated;
    const needle = trimmed.toLowerCase();
    const byType = (i: MediaItem) => {
      switch (filter) {
        case "all":
          return true;
        case "long":
          return !i.isLive && i.kind === "long";
        case "short":
          return !i.isLive && i.kind === "short";
        case "live":
          return i.isLive;
        case "subscriptions":
          return followedSet.has(i.platformId);
        case "channels":
          return i.creator.toLowerCase().includes(needle);
        case "playlist":
          return i.title.toLowerCase().includes(needle);
        default:
          return true;
      }
    };
    return dated.filter(byType);
  }, [items, pricing, filter, trimmed, hasQuery, followedSet, uploadDateFilter, customDateStart, customDateEnd]);

  const sorted = useMemo(() => sortByOption(filtered, sort), [filtered, sort]);
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [sorted]);
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visible = useMemo(() => sorted.slice(startIndex, startIndex + PAGE_SIZE), [sorted, startIndex]);
  const gridClass = videoColumns === 3 ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" : GRID_CLASS;
  useEffect(() => {
    onVideoResultsChange?.(visible, isLoading, error?.message);
  }, [visible, isLoading, error?.message, onVideoResultsChange]);
  const liveSources = data?.sources.filter((s) => s.state === "ok").length ?? 0;
  const [expanded, setExpanded] = useState<MediaItem | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const handlePageChange = (next: number) => {
    setPage(next);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="mx-auto flex w-full flex-col gap-4 p-3 lg:p-4">
      {!hasQuery ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <Search className="size-8 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">
            {mode === "adult" ? "Search adult videos" : "Search all platforms"}
          </p>
          <p className="max-w-md text-xs text-muted-foreground">
            {mode === "adult"
              ? "Type to search across every configured adult site. Results appear here in the main page — click any result to expand and play it in place."
              : "Type to search across every connected video platform. Results appear here in the main page — click any result to expand and play it in place."}
          </p>
        </div>
      ) : error ? (
        <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
          <AlertCircle className="size-8 text-destructive/60" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">Search failed</p>
          <p className="text-xs text-destructive">{error.message}</p>
        </div>
      ) : isLoading && !data ? (
        <div className={`${gridClass} gap-4`}>
          {Array.from({ length: 12 }, (_, index) => (
            <div key={index} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="aspect-video w-full animate-pulse bg-muted" />
              <div className="space-y-2 p-3">
                <div className="h-4 w-full animate-pulse bg-muted" />
                <div className="h-3 w-2/3 animate-pulse bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-sm text-muted-foreground">
            {items.length === 0
              ? describeSourceGaps(data?.sources ?? []) ?? "No results for this search."
              : "No videos match the selected filters."}
          </p>
        </div>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {total} result{total > 1 ? "s" : ""} from {liveSources} live source
            {liveSources === 1 ? "" : "s"} · showing {visible.length} on this page · click a
            result to play in place
          </p>
          <ul className={`${gridClass} gap-4`}>
            {visible.map((item, index) => (
              <li key={item.id}>
                <VideoCard
                  item={item}
                  onPlay={setExpanded}
                  compact
                />
              </li>
            ))}
          </ul>
          <div className="flex flex-col items-center gap-3 pt-2">
            <Pagination page={currentPage} totalPages={totalPages} onChange={handlePageChange} />
            <p className="text-xs text-muted-foreground">
              Page {currentPage} of {totalPages} · {PAGE_SIZE} per page
            </p>
          </div>
        </>
      )}
      <VideoPlayer item={expanded} onOpenChange={(open) => !open && setExpanded(null)} />
    </div>
  );
}

export function SearchView({ initialQuery = "", adult = false }: SearchViewProps) {
  const { country, activeProfile } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  // The search input lives in the top bar, which owns the query. Derive the
  // query straight from the prop so results always reflect what the user typed
  // (no stale internal state that could miss updates — the earlier glitch).
  const query = initialQuery;
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<MediaItem | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const trimmed = query.trim();
  const hasQuery = trimmed.length >= MIN_QUERY_LENGTH;
  // Free / Paid filter. Defaults to Free (matching the segmented toggle).
  const [pricing, setPricing] = useState<PricingFilter>("all");
  // In Adult Mode, search adult sites; otherwise search normal platforms.
  const adultSearch = useAdultSearch(trimmed, adult, country);
  const normalSearch = useSearchFeed(trimmed, country, undefined, !adult);
  const { data, error, isLoading } = adult ? adultSearch : normalSearch;

  // Merge this mode's uploaded videos (Prism / Spectrum) into the results so
  // the user's own free/paid uploads appear in search. Native videos match the
  // query by title / channel / tags.
  const nativeItems = useMemo(
    () => nativeVideosToMediaItems(activeProfile.id, mode).filter((item) => {
      const hay = `${item.title} ${item.creator} ${(item.tags ?? []).join(" ")}`.toLowerCase();
      return hay.includes(trimmed.toLowerCase());
    }),
    [activeProfile.id, mode, trimmed],
  );

  // Record search history for the active profile.
  useEffect(() => {
    if (trimmed.length >= MIN_QUERY_LENGTH) {
      recordSearch(activeProfile.id, trimmed, mode);
    }
  }, [trimmed, activeProfile.id]);

  // Reset to the first page whenever the query, results or filters change.
  useEffect(() => {
    setPage(1);
  }, [trimmed, data, filter, pricing]);

  const items = useMemo(() => [...nativeItems, ...(data?.items ?? [])], [nativeItems, data?.items]);
  const liveSources = data?.sources.filter((source) => source.state === "ok").length ?? 0;

  // Apply the selected filter to the raw results. Channels / playlist filters
  // narrow to items whose creator or title matches, since the aggregator does
  // not surface those as distinct entity types.
  const filtered = useMemo(() => {
    // Free / Paid filter: Free shows free videos (and unpriced public items);
    // Paid shows only videos marked paid.
    const priced =
      pricing === "all" ? items : pricing === "paid"
        ? items.filter((i) => i.pricing === "paid")
        : items.filter((i) => i.pricing !== "paid");
    if (filter === "all") return priced;
    if (filter === "long") return priced.filter((i) => !i.isLive && i.kind === "long");
    if (filter === "short") return priced.filter((i) => !i.isLive && i.kind === "short");
    if (filter === "live") return priced.filter((i) => i.isLive);
    const needle = trimmed.toLowerCase();
    return priced.filter(
      (i) =>
        i.creator.toLowerCase().includes(needle) ||
        i.title.toLowerCase().includes(needle),
    );
  }, [items, filter, trimmed, pricing]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(startIndex, startIndex + PAGE_SIZE);

  const handlePageChange = (next: number) => {
    setPage(next);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleExpand = (item: MediaItem) => {
    setExpanded(item);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Filter bar — the main search bar lives in the top bar, so this only
       * holds the result filters (single search bar across the app). */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-card/40 px-4 py-2">
        {SEARCH_FILTERS.map((f) => {
          const active = filter === f.value;
          return (
            <Button
              key={f.value}
              type="button"
              size="sm"
              variant={active ? "default" : "outline"}
              className="gap-1.5"
              aria-pressed={active}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </Button>
          );
        })}
        {/* Access type: All / Free / Paid. */}
        <div className="ml-1 inline-flex gap-1 rounded-lg border border-border bg-card/40 p-1" role="group" aria-label="Access type">
          {(["all", "free", "paid"] as const).map((value) => (
            <Button key={value} type="button" size="sm" variant={pricing === value ? "default" : "ghost"} className={`min-w-16 gap-1.5 ${pricing === value ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700" : ""}`} aria-pressed={pricing === value} onClick={() => setPricing(value)}>
              {value === "all" ? "All" : value === "free" ? "Free" : "Paid"}
            </Button>
          ))}
        </div>
        {filter !== "all" && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="ml-auto gap-1.5 text-xs"
            onClick={() => setFilter("all")}
          >
            <X className="size-3.5" /> Clear filter
          </Button>
        )}
      </div>

      {/* Results */}
      <div className="flex-1 overflow-auto">
        <div ref={resultsRef} className="mx-auto flex w-full flex-col gap-4 p-4 lg:p-6">
          {!hasQuery ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <Search className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">
                {adult ? "Search adult videos" : "Search all platforms"}
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                {adult
                  ? "Type to search across every configured adult site. Results appear here in the main page — click any result to expand and play it in place."
                  : "Type to search across every connected video platform. Results appear here in the main page — click any result to expand and play it in place."}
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
                {visible.map((item, index) => (
                  <li key={item.id}>
                    <VideoCard
                      item={item}
                      onPlay={handleExpand}
                      compact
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
      <VideoPlayer
        item={expanded}
        onOpenChange={(open) => !open && setExpanded(null)}
      />
    </div>
  );
}
