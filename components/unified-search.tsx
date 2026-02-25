"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { platforms } from "@/lib/platforms";
import { useSearch } from "@/hooks/use-videos";
import {
  Search,
  TrendingUp,
  Clock,
  ExternalLink,
  ArrowRight,
  X,
  Loader2,
  Eye,
  ThumbsUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface UnifiedSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const trendingSearches = [
  "live gaming streams",
  "cooking tutorials",
  "music videos 2026",
  "tech reviews",
  "travel vlogs",
  "fitness routines",
  "comedy sketches",
  "anime highlights",
];

const recentSearches = [
  "react tutorial",
  "lofi hip hop",
  "documentary 2026",
];

export function UnifiedSearch({ open, onOpenChange }: UnifiedSearchProps) {
  const [query, setQuery] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<Set<string>>(
    new Set()
  );
  const { results, loading: searchLoading, search: apiSearch, clear: clearResults } = useSearch();
  const [debounceTimer, setDebounceTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  // Keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && !open && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  // Debounced API search as user types
  useEffect(() => {
    if (debounceTimer) clearTimeout(debounceTimer);
    if (query.trim().length >= 3) {
      const timer = setTimeout(() => {
        apiSearch(query.trim());
      }, 500);
      setDebounceTimer(timer);
    } else {
      clearResults();
    }
    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const togglePlatform = useCallback((id: string) => {
    setSelectedPlatforms((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleSearch = useCallback(() => {
    if (!query.trim()) return;
    const targetPlatforms =
      selectedPlatforms.size > 0
        ? platforms.filter((p) => selectedPlatforms.has(p.id))
        : platforms.filter((p) => p.embedSupported);

    // Open search on each selected platform
    targetPlatforms.forEach((p) => {
      let searchUrl = p.url;
      switch (p.id) {
        case "youtube":
        case "youtube-shorts":
          searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
          break;
        case "tiktok":
          searchUrl = `https://www.tiktok.com/search?q=${encodeURIComponent(query)}`;
          break;
        case "twitch":
          searchUrl = `https://www.twitch.tv/search?term=${encodeURIComponent(query)}`;
          break;
        case "vimeo":
          searchUrl = `https://vimeo.com/search?q=${encodeURIComponent(query)}`;
          break;
        case "dailymotion":
          searchUrl = `https://www.dailymotion.com/search/${encodeURIComponent(query)}`;
          break;
        case "reddit-video":
          searchUrl = `https://www.reddit.com/search/?q=${encodeURIComponent(query)}&type=link`;
          break;
        case "bilibili":
          searchUrl = `https://search.bilibili.com/all?keyword=${encodeURIComponent(query)}`;
          break;
        case "niconico":
          searchUrl = `https://www.nicovideo.jp/search/${encodeURIComponent(query)}`;
          break;
        case "rumble":
          searchUrl = `https://rumble.com/search/video?q=${encodeURIComponent(query)}`;
          break;
        case "kick":
          searchUrl = `https://kick.com/search?query=${encodeURIComponent(query)}`;
          break;
        case "odysee":
          searchUrl = `https://odysee.com/$/search?q=${encodeURIComponent(query)}`;
          break;
        case "peertube":
          searchUrl = `https://search.joinpeertube.org/search?search=${encodeURIComponent(query)}`;
          break;
        case "rutube":
          searchUrl = `https://rutube.ru/search/?query=${encodeURIComponent(query)}`;
          break;
        case "vk-video":
          searchUrl = `https://vk.com/video?q=${encodeURIComponent(query)}`;
          break;
        case "naver-tv":
          searchUrl = `https://search.naver.com/search.naver?where=video&query=${encodeURIComponent(query)}`;
          break;
        case "afreecatv":
          searchUrl = `https://www.afreecatv.com/search?szSearchType=total&szKeyword=${encodeURIComponent(query)}`;
          break;
        case "facebook-watch":
          searchUrl = `https://www.facebook.com/watch/search/?q=${encodeURIComponent(query)}`;
          break;
        case "crunchyroll":
          searchUrl = `https://www.crunchyroll.com/search?q=${encodeURIComponent(query)}`;
          break;
        case "trovo":
          searchUrl = `https://trovo.live/search?q=${encodeURIComponent(query)}`;
          break;
        default:
          searchUrl = `${p.url}/search?q=${encodeURIComponent(query)}`;
      }
      window.open(searchUrl, "_blank", "noopener,noreferrer");
    });
    onOpenChange(false);
  }, [query, selectedPlatforms, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
        <DialogHeader className="sr-only">
          <DialogTitle>Search across all video platforms</DialogTitle>
        </DialogHeader>

        {/* Search input */}
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="size-5 shrink-0 text-muted-foreground" />
          <input
            placeholder="Search across all video platforms..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSearch();
            }}
            className="flex-1 bg-transparent text-lg text-foreground outline-none placeholder:text-muted-foreground"
            autoFocus
          />
          {query && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <X className="size-4" />
            </Button>
          )}
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Platform selection */}
        <div className="border-b border-border px-4 py-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            Search on specific platforms (leave empty for all):
          </p>
          <ScrollArea className="max-h-32">
            <div className="flex flex-wrap gap-1.5">
              {platforms.map((p) => (
                <button
                  key={p.id}
                  onClick={() => togglePlatform(p.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                    selectedPlatforms.has(p.id)
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-muted-foreground hover:text-foreground"
                  )}
                >
                  <div
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  {p.name}
                </button>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* Results / suggestions */}
        <ScrollArea className="max-h-80">
          <div className="p-4">
            {/* Inline API search results */}
            {searchLoading && (
              <div className="mb-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <Loader2 className="size-3 animate-spin" />
                  Searching across platforms...
                </div>
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-lg border border-border p-2">
                    <Skeleton className="size-12 shrink-0 rounded" />
                    <div className="flex-1 space-y-1">
                      <Skeleton className="h-3 w-3/4" />
                      <Skeleton className="h-2 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {results.length > 0 && !searchLoading && (
              <div className="mb-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <Search className="size-3" />
                  {results.length} results from live APIs
                </div>
                <div className="space-y-1">
                  {results.slice(0, 10).map((video) => {
                    const p = platforms.find((pl) => pl.id === video.platformId);
                    return (
                      <button
                        key={video.id}
                        onClick={() => {
                          if (video.videoUrl) {
                            window.open(video.videoUrl, "_blank", "noopener,noreferrer");
                          }
                        }}
                        className="flex w-full items-center gap-3 rounded-lg border border-border p-2 text-left transition-colors hover:bg-accent/50"
                      >
                        {/* Thumbnail */}
                        {video.thumbnail ? (
                          <img
                            src={video.thumbnail}
                            alt={video.title}
                            className="size-12 shrink-0 rounded object-cover"
                          />
                        ) : (
                          <div
                            className="flex size-12 shrink-0 items-center justify-center rounded"
                            style={{ background: `linear-gradient(135deg, ${p?.color ?? "#333"}30, transparent)` }}
                          >
                            <span className="text-lg">{p?.icon}</span>
                          </div>
                        )}
                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground line-clamp-1">{video.title}</p>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                            <span>{video.channel}</span>
                            {p && (
                              <Badge
                                variant="secondary"
                                className="text-[8px] px-1 py-0"
                                style={{ color: p.color }}
                              >
                                {p.icon} {p.name}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                            <span className="flex items-center gap-0.5">
                              <Eye className="size-2.5" />
                              {video.views}
                            </span>
                            <span className="flex items-center gap-0.5">
                              <ThumbsUp className="size-2.5" />
                              {video.likes}
                            </span>
                            <span>{video.duration}</span>
                          </div>
                        </div>
                        <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Trending */}
            {results.length === 0 && !searchLoading && (
              <div className="mb-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <TrendingUp className="size-3" />
                  Trending Searches
                </div>
                <div className="flex flex-wrap gap-2">
                  {trendingSearches.map((t) => (
                    <button
                      key={t}
                      onClick={() => setQuery(t)}
                      className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm text-foreground transition-colors hover:border-primary/30 hover:bg-primary/5"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Recent */}
            {results.length === 0 && !searchLoading && recentSearches.length > 0 && (
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <Clock className="size-3" />
                  Recent
                </div>
                <div className="space-y-1">
                  {recentSearches.map((r) => (
                    <button
                      key={r}
                      onClick={() => setQuery(r)}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-accent"
                    >
                      <Clock className="size-3 text-muted-foreground" />
                      {r}
                      <ArrowRight className="ml-auto size-3 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Search button */}
        <div className="flex items-center justify-between border-t border-border bg-card/50 px-4 py-3">
          <span className="text-xs text-muted-foreground">
            {selectedPlatforms.size > 0
              ? `Searching ${selectedPlatforms.size} platform${selectedPlatforms.size > 1 ? "s" : ""}`
              : "Searching all platforms"}
            {results.length > 0 && ` · ${results.length} results`}
          </span>
          <div className="flex items-center gap-2">
            <Button onClick={handleSearch} disabled={!query.trim()} variant="outline" className="gap-2">
              <ExternalLink className="size-4" />
              Open in Tabs
            </Button>
            <Button onClick={() => apiSearch(query)} disabled={!query.trim() || searchLoading} className="gap-2">
              {searchLoading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              Search
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
