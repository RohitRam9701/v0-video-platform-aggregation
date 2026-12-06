"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VideoCard } from "@/components/video-card";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import { InlinePlayer } from "@/components/omnvid/inline-player";
import type { PlayableVideo } from "@/components/omnvid/video-stage";
import { useSearchFeed } from "@/hooks/use-feed";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { recordSearch } from "@/lib/library";
import { describeSourceGaps } from "@/components/source-chips";
import type { MediaItem } from "@/lib/aggregator/types";

const MIN_QUERY_LENGTH = 2;

interface SearchViewProps {
  initialQuery?: string;
  onQueryChange?: (query: string) => void;
}

export function SearchView({ initialQuery = "", onQueryChange }: SearchViewProps) {
  const { country, activeProfile } = useOmnvid();
  const [query, setQuery] = useState(initialQuery);
  const [expanded, setExpanded] = useState<PlayableVideo | null>(null);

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

  const items = data?.items ?? [];
  const liveSources = data?.sources.filter((source) => source.state === "ok").length ?? 0;

  const handleExpand = (item: MediaItem) => {
    setExpanded({
      id: item.id,
      title: item.title,
      creator: item.creator,
      url: item.url,
      embedUrl: item.embedUrl,
      twitchChannel: item.twitchChannel,
      platformId: item.platformId,
      thumbnail: item.thumbnail,
    });
  };

  // Expanded in-page player.
  if (expanded) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <InlinePlayer video={expanded} onBack={() => setExpanded(null)} />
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
        <div className="mx-auto flex max-w-4xl flex-col gap-4 p-4 lg:p-6">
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 6 }, (_, index) => (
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
                {items.length} result{items.length > 1 ? "s" : ""} from {liveSources} live source
                {liveSources === 1 ? "" : "s"} · click a result to play in place
              </p>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((item) => (
                  <li key={item.id}>
                    <VideoCard
                      item={item}
                      onPlay={handleExpand}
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
