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
import { platforms } from "@/lib/platforms";
import {
  Search,
  TrendingUp,
  Clock,
  ExternalLink,
  ArrowRight,
  X,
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
            {/* Trending */}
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

            {/* Recent */}
            {recentSearches.length > 0 && (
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
          </span>
          <Button onClick={handleSearch} disabled={!query.trim()} className="gap-2">
            <Search className="size-4" />
            Search
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
