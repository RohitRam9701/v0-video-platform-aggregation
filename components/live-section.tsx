"use client";

import { useState } from "react";
import { ExternalLink, RefreshCw, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceChips, describeSourceGaps } from "@/components/source-chips";
import { useFeed } from "@/hooks/use-feed";
import type { MediaItem } from "@/lib/aggregator/types";
import { currentHostname, formatAgo, formatCount, resolveEmbedSrc } from "@/lib/media";
import { platformById } from "@/lib/platforms";
import { cn } from "@/lib/utils";

interface LiveSectionProps {
  country: string;
}

export function LiveSection({ country }: LiveSectionProps) {
  const { data, error, isLoading, isValidating, refresh } = useFeed({ filter: "live", country });
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const sources = data?.sources ?? [];
  const streams = (data?.items ?? []).filter((item) => !sourceId || item.platformId === sourceId);
  const featured: MediaItem | undefined = streams.find((stream) => stream.id === selectedId) ?? streams[0];
  const embedSrc = featured ? resolveEmbedSrc(featured, currentHostname()) : undefined;
  const platform = featured ? platformById(featured.platformId) : undefined;

  const playerFallback = isLoading && !data
    ? "Loading live streams..."
    : error?.message ?? describeSourceGaps(sources) ?? "No live streams right now.";

  return (
    <section aria-label="Live streams" className="flex min-h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <SourceChips
            sources={sources}
            activeId={sourceId}
            onSelect={(id) => {
              setSourceId(id);
              setSelectedId(null);
            }}
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="gap-1"
          onClick={() => refresh()}
          disabled={isValidating}
          aria-label="Refresh live streams"
        >
          <RefreshCw className={cn("size-4", isValidating && "animate-spin")} />
          Refresh
        </Button>
      </div>

      <div className="flex flex-1 flex-col lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="relative aspect-video w-full bg-muted">
            {featured && embedSrc ? (
              <iframe
                key={featured.id}
                src={embedSrc}
                title={featured.title}
                className="absolute inset-0 size-full border-0"
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                allowFullScreen
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
                {playerFallback}
              </div>
            )}
          </div>

          {featured && (
            <div className="flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="gap-1 border-0 bg-destructive text-[10px] font-bold text-destructive-foreground">LIVE</Badge>
                <span className="text-xs text-muted-foreground">{platform?.name}</span>
              </div>
              <h2 className="text-base font-semibold leading-snug text-foreground">{featured.title}</h2>
              <p className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>{featured.creator}</span>
                {featured.viewers !== undefined && (
                  <span className="flex items-center gap-1">
                    <Users className="size-3" aria-hidden="true" />
                    {formatCount(featured.viewers)} watching
                  </span>
                )}
                {featured.publishedAt && <span>Started {formatAgo(featured.publishedAt)}</span>}
              </p>
              {!embedSrc && (
                <Button asChild variant="outline" size="sm" className="w-fit gap-1.5">
                  <a href={featured.url} target="_blank" rel="noopener noreferrer">
                    Watch on {platform?.name ?? "platform"}
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                </Button>
              )}
            </div>
          )}
        </div>

        <aside className="flex min-h-0 flex-col border-t border-border lg:w-80 lg:border-l lg:border-t-0">
          <p className="px-4 py-3 text-xs text-muted-foreground">{streams.length} live now</p>
          {isLoading && !data ? (
            <div className="space-y-2 px-4">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-16 w-full" />
              ))}
            </div>
          ) : (
            <ScrollArea className="max-h-[60vh] lg:max-h-none lg:flex-1">
              <ul className="space-y-1 px-2 pb-4">
                {streams.map((stream) => {
                  const isActive = stream.id === featured?.id;
                  return (
                    <li key={stream.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(stream.id)}
                        aria-pressed={isActive}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors",
                          isActive ? "bg-primary/10" : "hover:bg-accent/50",
                        )}
                      >
                        <span className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-muted">
                          {stream.thumbnail && (
                            <img src={stream.thumbnail} alt="" loading="lazy" className="size-full object-cover" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 block text-xs font-medium text-foreground">{stream.title}</span>
                          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                            {stream.creator} · {platformById(stream.platformId)?.name}
                          </span>
                          {stream.viewers !== undefined && (
                            <span className="mt-0.5 block text-[11px] text-muted-foreground">
                              {formatCount(stream.viewers)} watching
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          )}
        </aside>
      </div>
    </section>
  );
}
