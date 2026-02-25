"use client";

import { useState } from "react";
import { VideoCard } from "@/components/video-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { platforms, type Platform } from "@/lib/platforms";
import { useVideos } from "@/hooks/use-videos";
import { Filter, TrendingUp, Clock, Sparkles, Globe, Flame, RefreshCw, AlertCircle, Wifi } from "lucide-react";

interface MainFeedProps {
  onBrowsePlatform: (platform: Platform) => void;
}

const feedFilters = [
  { label: "For You", icon: Sparkles, filter: "foryou" },
  { label: "Trending", icon: TrendingUp, filter: "trending" },
  { label: "Latest", icon: Clock, filter: "latest" },
  { label: "Most Viewed", icon: Flame, filter: "popular" },
];

export function MainFeed({ onBrowsePlatform }: MainFeedProps) {
  const [activeFilter, setActiveFilter] = useState("For You");
  const [activePlatformFilter, setActivePlatformFilter] = useState<string | null>(null);

  const currentFilter = feedFilters.find((f) => f.label === activeFilter)?.filter ?? "trending";
  const { videos, loading, error, isFallback, refetch } = useVideos({ filter: currentFilter });

  const filteredVideos = activePlatformFilter
    ? videos.filter((v) => v.platformId === activePlatformFilter)
    : videos;

  const uniquePlatformIds = [...new Set(videos.map((v) => v.platformId))];
  const feedPlatforms = uniquePlatformIds
    .map((id) => platforms.find((p) => p.id === id))
    .filter(Boolean) as Platform[];

  return (
    <div className="p-4 lg:p-6">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Unified Feed</h2>
          <p className="text-xs text-muted-foreground">
            {loading
              ? "Fetching content from video platforms..."
              : `Content from ${feedPlatforms.length} platforms across the globe`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isFallback && !loading && (
            <Badge variant="outline" className="gap-1 text-xs text-amber-500 border-amber-500/30">
              <Wifi className="size-3" />
              Offline
            </Badge>
          )}
          {!isFallback && !loading && videos.length > 0 && (
            <Badge variant="outline" className="gap-1 text-xs text-emerald-500 border-emerald-500/30">
              <Wifi className="size-3" />
              Live
            </Badge>
          )}
          <Badge variant="outline" className="gap-1 text-xs">
            <Globe className="size-3" />
            {filteredVideos.length} videos
          </Badge>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => refetch(currentFilter)}
            disabled={loading}
            aria-label="Refresh feed"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Filters row */}
      <div className="mb-6 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="size-4 text-muted-foreground shrink-0" />
          {feedFilters.map((filter) => (
            <Button
              key={filter.label}
              variant={activeFilter === filter.label ? "default" : "outline"}
              size="sm"
              className="gap-1.5"
              onClick={() => setActiveFilter(filter.label)}
            >
              <filter.icon className="size-3.5" />
              {filter.label}
            </Button>
          ))}
        </div>

        {/* Platform quick filters */}
        {feedPlatforms.length > 0 && (
          <ScrollArea className="w-full">
            <div className="flex items-center gap-1.5">
              <Button
                variant={activePlatformFilter === null ? "secondary" : "ghost"}
                size="sm"
                className="shrink-0 h-7 text-xs"
                onClick={() => setActivePlatformFilter(null)}
              >
                All Platforms
              </Button>
              {feedPlatforms.map((p) => (
                <Button
                  key={p.id}
                  variant={activePlatformFilter === p.id ? "secondary" : "ghost"}
                  size="sm"
                  className="shrink-0 gap-1.5 h-7 text-xs"
                  onClick={() =>
                    setActivePlatformFilter(
                      activePlatformFilter === p.id ? null : p.id
                    )
                  }
                >
                  <div
                    className="size-2 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  {p.name}
                </Button>
              ))}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        )}
      </div>

      {/* Error state */}
      {error && !loading && videos.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <AlertCircle className="size-10 mb-3 text-destructive/60" />
          <p className="text-sm font-medium mb-1">Failed to load videos</p>
          <p className="text-xs mb-4">{error}</p>
          <Button variant="outline" size="sm" onClick={() => refetch(currentFilter)}>
            <RefreshCw className="size-3.5 mr-1.5" />
            Try Again
          </Button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && videos.length === 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-border bg-card">
              <Skeleton className="aspect-video w-full" />
              <div className="p-3 space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Video grid */}
      {filteredVideos.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredVideos.map((video, i) => {
            const platform = platforms.find((p) => p.id === video.platformId);
            if (!platform) return null;
            return (
              <VideoCard
                key={video.id || i}
                title={video.title}
                channel={video.channel}
                platform={platform.name}
                platformColor={platform.color}
                platformIcon={platform.icon}
                views={video.views}
                duration={video.duration}
                likes={video.likes}
                thumbnail={i}
                timeAgo={video.timeAgo}
                thumbnailUrl={video.thumbnail}
                videoUrl={video.videoUrl}
              />
            );
          })}
        </div>
      )}

      {/* Load more */}
      <div className="mt-8 flex justify-center">
        <Button
          variant="outline"
          size="lg"
          className="gap-2"
          onClick={() => refetch(currentFilter)}
          disabled={loading}
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Loading..." : "Refresh from All Platforms"}
        </Button>
      </div>
    </div>
  );
}
