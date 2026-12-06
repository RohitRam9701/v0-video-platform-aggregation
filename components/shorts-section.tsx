"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceChips, describeSourceGaps } from "@/components/source-chips";
import { useFeed } from "@/hooks/use-feed";
import { currentHostname, formatCount, resolveEmbedSrc } from "@/lib/media";
import { platformById } from "@/lib/platforms";
import { cn } from "@/lib/utils";

interface ShortsSectionProps {
  country: string;
}

export function ShortsSection({ country }: ShortsSectionProps) {
  const { data, error, isLoading, isValidating, refresh } = useFeed({ filter: "shorts", country });
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [index, setIndex] = useState(0);

  const sources = data?.sources ?? [];
  const shorts = (data?.items ?? []).filter((item) => !sourceId || item.platformId === sourceId);
  const currentIndex = Math.min(index, Math.max(shorts.length - 1, 0));
  const current = shorts[currentIndex];
  const platform = current ? platformById(current.platformId) : undefined;
  const embedSrc = current ? resolveEmbedSrc(current, currentHostname()) : undefined;

  const step = (delta: number) => {
    if (shorts.length === 0) return;
    setIndex((currentIndex + delta + shorts.length) % shorts.length);
  };

  return (
    <section aria-label="Short videos" className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <SourceChips
            sources={sources}
            activeId={sourceId}
            onSelect={(id) => {
              setSourceId(id);
              setIndex(0);
            }}
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => refresh()}
          disabled={isValidating}
          aria-label="Refresh shorts"
        >
          <RefreshCw className={cn("size-4", isValidating && "animate-spin")} />
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center gap-4 p-4">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => step(-1)}
          disabled={shorts.length < 2}
          aria-label="Previous short"
        >
          <ChevronLeft className="size-4" />
        </Button>

        <div className="relative flex h-full max-h-[calc(100vh-15rem)] aspect-[9/16] overflow-hidden rounded-2xl border border-border bg-card">
          {isLoading && !data ? (
            <Skeleton className="size-full" />
          ) : current ? (
            embedSrc ? (
              <iframe
                key={current.id}
                src={embedSrc}
                title={current.title}
                className="size-full border-0"
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                allowFullScreen
              />
            ) : (
              <div className="relative flex size-full flex-col items-center justify-center gap-4 p-6 text-center">
                {current.thumbnail && (
                  <img src={current.thumbnail} alt="" className="absolute inset-0 size-full object-cover opacity-30" />
                )}
                <p className="relative text-sm text-foreground">This short plays on {platform?.name ?? "its platform"}.</p>
                <Button asChild className="relative gap-2">
                  <a href={current.url} target="_blank" rel="noopener noreferrer">
                    Watch on {platform?.name ?? "platform"}
                    <ExternalLink className="size-4" aria-hidden="true" />
                  </a>
                </Button>
              </div>
            )
          ) : (
            <div role={error ? "alert" : undefined} className="flex size-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
              {error?.message ?? describeSourceGaps(sources) ?? "No shorts available right now."}
            </div>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => step(1)}
          disabled={shorts.length < 2}
          aria-label="Next short"
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

      {current && (
        <div className="border-t border-border">
          <p className="truncate px-4 pt-3 text-sm font-medium text-foreground">{current.title}</p>
          <p className="px-4 text-xs text-muted-foreground">
            {current.creator}
            {current.views !== undefined ? ` · ${formatCount(current.views)} views` : ""}
            {` · ${currentIndex + 1} of ${shorts.length}`}
          </p>
          <ScrollArea className="w-full">
            <ul className="flex gap-2 p-3">
              {shorts.map((short, position) => (
                <li key={short.id}>
                  <button
                    type="button"
                    onClick={() => setIndex(position)}
                    aria-pressed={position === currentIndex}
                    className={cn(
                      "w-40 rounded-lg border px-3 py-2 text-left transition-colors",
                      position === currentIndex ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/40",
                    )}
                  >
                    <span className="line-clamp-2 block text-xs font-medium text-foreground">{short.title}</span>
                    <span className="mt-1 block truncate text-[10px] text-muted-foreground">{short.creator}</span>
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
