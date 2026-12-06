"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { VideoCard } from "@/components/video-card";
import { useFeed } from "@/hooks/use-videos";
import { useRegion } from "@/components/region-provider";
import { platformById } from "@/lib/platforms";
import type { FeedKind } from "@/lib/providers/types";
import { AlertCircle, CheckCircle2, Globe, KeyRound, RefreshCw, XCircle } from "lucide-react";

interface FeedViewProps {
  kind: FeedKind;
  title: string;
  subtitle?: string;
  /** Limit to one platform (uses that platform's own API) */
  platform?: string;
  vertical?: boolean;
  onOpenApiConfig?: () => void;
}

export function FeedView({ kind, title, subtitle, platform, vertical, onOpenApiConfig }: FeedViewProps) {
  const { videos, providers, loading, error, refetch } = useFeed(kind, platform);
  const { effective } = useRegion();
  const [platformFilter, setPlatformFilter] = useState<string | null>(null);

  const shown = platformFilter ? videos.filter((v) => v.platformId === platformFilter) : videos;
  const platformIds = [...new Set(videos.map((v) => v.platformId))];
  const notConfigured = providers.filter((p) => !p.ok && p.error?.startsWith("Not configured"));
  const failed = providers.filter((p) => !p.ok && !p.error?.startsWith("Not configured"));
  const gridClass = vertical
    ? "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
    : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

  return (
    <div className="p-4 lg:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">{title}</h2>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          {effective && (
            <Badge variant="outline" className="gap-1 text-xs">
              <Globe className="size-3" />
              {effective.flag} {effective.name}
            </Badge>
          )}
          <Badge variant="outline" className="text-xs">
            {shown.length} videos
          </Badge>
          <Button variant="ghost" size="icon-sm" onClick={() => void refetch()} disabled={loading} aria-label="Refresh">
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {platformIds.length > 1 && (
        <ScrollArea className="mb-4 w-full">
          <div className="flex items-center gap-1.5 pb-2">
            <Button
              variant={platformFilter === null ? "secondary" : "ghost"}
              size="sm"
              className="h-7 shrink-0 text-xs"
              onClick={() => setPlatformFilter(null)}
            >
              All platforms
            </Button>
            {platformIds.map((id) => {
              const p = platformById.get(id);
              return (
                <Button
                  key={id}
                  variant={platformFilter === id ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 shrink-0 gap-1.5 text-xs"
                  onClick={() => setPlatformFilter(platformFilter === id ? null : id)}
                >
                  <span className="size-2 rounded-full" style={{ backgroundColor: p?.color ?? "#888" }} />
                  {p?.name ?? id}
                </Button>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      )}

      {loading && videos.length === 0 && (
        <div className={gridClass}>
          {Array.from({ length: vertical ? 12 : 8 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-border bg-card">
              <Skeleton className={vertical ? "aspect-[9/16] w-full" : "aspect-video w-full"} />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="flex flex-col items-center py-12 text-muted-foreground">
          <AlertCircle className="mb-3 size-9 text-destructive/60" />
          <p className="mb-1 text-sm font-medium">Couldn&apos;t load videos</p>
          <p className="mb-4 text-xs">{error}</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && videos.length === 0 && (
        <div className="flex flex-col items-center py-12 text-center text-muted-foreground">
          <KeyRound className="mb-3 size-9 opacity-60" />
          <p className="mb-1 text-sm font-medium text-foreground">No videos from the connected sources</p>
          <p className="mb-4 max-w-md text-xs">
            This feed needs at least one connected API. Add keys in your Vercel project&apos;s environment variables
            (see API Configuration for the exact names).
          </p>
          {onOpenApiConfig && (
            <Button variant="outline" size="sm" onClick={onOpenApiConfig}>
              Open API Configuration
            </Button>
          )}
        </div>
      )}

      {shown.length > 0 && (
        <div className={gridClass}>
          {shown.map((v) => (
            <VideoCard key={`${v.platformId}:${v.id}`} video={v} vertical={vertical} />
          ))}
        </div>
      )}

      {providers.length > 0 && (
        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-3 text-[11px] text-muted-foreground">
          <span className="font-medium">Sources:</span>
          {providers.map((p) => (
            <span key={p.id} className="flex items-center gap-1" title={p.error}>
              {p.ok ? (
                <CheckCircle2 className="size-3 text-emerald-500" />
              ) : (
                <XCircle className="size-3 text-amber-500" />
              )}
              {platformById.get(p.id)?.name ?? p.id}
              {p.ok ? ` (${p.count})` : p.error?.startsWith("Not configured") ? " – needs key" : " – error"}
            </span>
          ))}
          {notConfigured.length > 0 && onOpenApiConfig && (
            <button className="underline underline-offset-2 hover:text-foreground" onClick={onOpenApiConfig}>
              Connect more
            </button>
          )}
          {failed.length > 0 && <span className="text-amber-500">Hover a ✗ for details</span>}
        </div>
      )}
    </div>
  );
}
