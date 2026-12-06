"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PlayerDialog } from "@/components/player-dialog";
import { describeSourceGaps } from "@/components/source-chips";
import { useSearchFeed } from "@/hooks/use-feed";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { recordSearch } from "@/lib/library";
import type { MediaItem } from "@/lib/aggregator/types";
import { canEmbed, formatCount } from "@/lib/media";
import { platformById, readableColor } from "@/lib/platforms";

const SUGGESTIONS = ["cricket highlights", "bollywood trailers", "lofi music", "street food recipes", "tech reviews", "stand up comedy"];
const DEBOUNCE_MS = 400;
const MIN_QUERY_LENGTH = 2;

interface UnifiedSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  country: string;
}

export function UnifiedSearch({ open, onOpenChange, country }: UnifiedSearchProps) {
  const { activeProfile } = useOmnvid();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const { data, error, isLoading } = useSearchFeed(debouncedQuery, country);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Record search history for the active profile.
  useEffect(() => {
    if (debouncedQuery.length >= MIN_QUERY_LENGTH) {
      recordSearch(activeProfile.id, debouncedQuery);
    }
  }, [debouncedQuery, activeProfile.id]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")) return;
      event.preventDefault();
      onOpenChange(true);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onOpenChange]);

  const items = data?.items ?? [];
  const hasQuery = debouncedQuery.length >= MIN_QUERY_LENGTH;
  const liveSources = data?.sources.filter((source) => source.state === "ok").length ?? 0;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Search all platforms</DialogTitle>
            <DialogDescription>Search videos across every connected platform.</DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search videos across all platforms"
              aria-label="Search videos"
              autoFocus
              className="h-12 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
            />
          </div>

          <div className="max-h-[60vh] overflow-auto p-4">
            {!hasQuery ? (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">Try a search</p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((suggestion) => (
                    <Button
                      key={suggestion}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setQuery(suggestion)}
                    >
                      {suggestion}
                    </Button>
                  ))}
                </div>
              </div>
            ) : isLoading && !data ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }, (_, index) => (
                  <Skeleton key={index} className="h-20 w-full" />
                ))}
              </div>
            ) : error ? (
              <p role="alert" className="text-sm text-destructive">{error.message}</p>
            ) : items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {describeSourceGaps(data?.sources ?? []) ?? "No results for this search."}
              </p>
            ) : (
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item.id}>
                    <SearchResult item={item} onPlay={setSelected} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
            {hasQuery && data
              ? `${items.length} results from ${liveSources} live sources`
              : "Results come from live platform APIs. Press / to search anytime."}
          </p>
        </DialogContent>
      </Dialog>

      <PlayerDialog item={selected} onOpenChange={(isOpen) => !isOpen && setSelected(null)} />
    </>
  );
}

interface SearchResultProps {
  item: MediaItem;
  onPlay: (item: MediaItem) => void;
}

function SearchResult({ item, onPlay }: SearchResultProps) {
  const platform = platformById(item.platformId);
  const embeddable = canEmbed(item);

  const activate = () => {
    if (embeddable) onPlay(item);
    else window.open(item.url, "_blank", "noopener,noreferrer");
  };

  return (
    <button
      type="button"
      onClick={activate}
      className="flex w-full items-center gap-3 rounded-lg border border-border bg-card p-2 text-left transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-md bg-muted">
        {item.thumbnail && <img src={item.thumbnail} alt="" loading="lazy" className="size-full object-cover" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-sm font-medium text-foreground">{item.title}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.creator}</span>
        <span className="mt-1 flex items-center gap-2 text-[11px]">
          <span className="font-semibold" style={{ color: platform ? readableColor(platform.color) : undefined }}>
            {platform?.name ?? item.platformId}
          </span>
          {item.views !== undefined && (
            <span className="text-muted-foreground">{formatCount(item.views)} views</span>
          )}
        </span>
      </span>
    </button>
  );
}
