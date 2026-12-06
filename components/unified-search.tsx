"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { API_PLATFORM_IDS, platformById, platforms } from "@/lib/platforms";
import { platformSearchUrl } from "@/lib/search-links";
import { useSearch } from "@/hooks/use-videos";
import { useRegion } from "@/components/region-provider";
import { usePlayer } from "@/components/player-provider";
import { Clock, ExternalLink, Eye, Loader2, Search, TrendingUp, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface UnifiedSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SUGGESTIONS: Record<string, string[]> = {
  IN: ["bollywood songs", "ipl highlights", "hindi recipes", "tech review hindi", "bhajan", "stand up comedy", "cricket live", "news live"],
  default: ["live gaming", "cooking tutorials", "music videos", "tech reviews", "travel vlogs", "fitness", "comedy", "documentary"],
};
const RECENT_KEY = "omnivid_recent_searches";
const MAX_OPEN_TABS = 8;

export function UnifiedSearch({ open, onOpenChange }: UnifiedSearchProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [recent, setRecent] = useState<string[]>([]);
  const { videos, providers, loading, error, search, clear } = useSearch();
  const { effective } = useRegion();
  const { play } = usePlayer();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const suggestions = SUGGESTIONS[effective?.code ?? ""] ?? (effective?.code === "IN" ? SUGGESTIONS.IN : SUGGESTIONS.default);

  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"));
    } catch {
      setRecent([]);
    }
  }, []);

  // "/" opens search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t?.isContentEditable;
      if (e.key === "/" && !open && !typing) {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const remember = useCallback((q: string) => {
    setRecent((prev) => {
      const next = [q, ...prev.filter((x) => x !== q)].slice(0, 5);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // storage unavailable
      }
      return next;
    });
  }, []);

  // Debounced live search
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const q = query.trim();
    if (q.length < 3) {
      clear();
      return;
    }
    timer.current = setTimeout(() => void search(q), 500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query, search, clear]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const openOnPlatforms = () => {
    const q = query.trim();
    if (!q) return;
    remember(q);
    [...selected].slice(0, MAX_OPEN_TABS).forEach((id) => {
      const p = platformById.get(id);
      if (p) window.open(platformSearchUrl(p, q).url, "_blank", "noopener,noreferrer");
    });
  };

  const showResults = videos.length > 0 && !loading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl gap-0 overflow-hidden p-0" showCloseButton={false}>
        <DialogHeader className="sr-only">
          <DialogTitle>Search across all video platforms</DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="size-5 shrink-0 text-muted-foreground" />
          <input
            placeholder="Search across all connected platforms..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim()) {
                remember(query.trim());
                void search(query.trim());
              }
            }}
            className="flex-1 bg-transparent text-lg text-foreground outline-none placeholder:text-muted-foreground"
            autoFocus
          />
          {query && (
            <Button variant="ghost" size="icon-sm" onClick={() => setQuery("")} aria-label="Clear search">
              <X className="size-4" />
            </Button>
          )}
        </div>

        <ScrollArea className="max-h-[22rem]">
          <div className="p-4">
            {loading && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <Loader2 className="size-3 animate-spin" />
                  Searching connected platforms...
                </div>
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-lg border border-border p-2">
                    <Skeleton className="h-12 w-20 shrink-0 rounded" />
                    <div className="flex-1 space-y-1">
                      <Skeleton className="h-3 w-3/4" />
                      <Skeleton className="h-2 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {error && !loading && <p className="text-sm text-destructive">Search failed: {error}</p>}

            {showResults && (
              <div className="space-y-1">
                <p className="mb-2 text-xs font-medium text-muted-foreground">{videos.length} results from live APIs</p>
                {videos.map((v) => {
                  const p = platformById.get(v.platformId);
                  return (
                    <button
                      key={`${v.platformId}:${v.id}`}
                      onClick={() => {
                        remember(query.trim());
                        onOpenChange(false);
                        play(v);
                      }}
                      className="flex w-full items-center gap-3 rounded-lg border border-border p-2 text-left transition-colors hover:bg-accent/50"
                    >
                      {v.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={v.thumbnail}
                          alt=""
                          className="h-12 w-20 shrink-0 rounded object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded bg-muted text-sm">
                          {p?.icon}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-medium text-foreground">{v.title}</p>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span className="truncate">{v.channel}</span>
                          {p && (
                            <Badge variant="secondary" className="px-1 py-0 text-[8px]" style={{ color: p.color }}>
                              {p.name}
                            </Badge>
                          )}
                          <span className="flex items-center gap-0.5">
                            <Eye className="size-2.5" />
                            {v.views}
                          </span>
                          {v.duration && <span>{v.duration}</span>}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {!loading && !showResults && query.trim().length >= 3 && !error && providers.length > 0 && (
              <p className="text-sm text-muted-foreground">
                No results from the connected platforms. Try different words, or open the search on other platforms below.
              </p>
            )}

            {!loading && !showResults && query.trim().length < 3 && (
              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <TrendingUp className="size-3" />
                    Suggestions{effective ? ` for ${effective.name}` : ""}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((t) => (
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
                {recent.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <Clock className="size-3" />
                      Recent
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {recent.map((r) => (
                        <button
                          key={r}
                          onClick={() => setQuery(r)}
                          className="rounded-lg px-3 py-1.5 text-sm text-foreground hover:bg-accent"
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="border-t border-border bg-card/50 px-4 py-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            Platforms without a public API: pick up to {MAX_OPEN_TABS} to open the search on their own site
          </p>
          <ScrollArea className="max-h-24">
            <div className="flex flex-wrap gap-1.5">
              {platforms
                .filter((p) => !API_PLATFORM_IDS.has(p.id))
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => toggle(p.id)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                      selected.has(p.id)
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className="size-1.5 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}
                  </button>
                ))}
            </div>
          </ScrollArea>
          <div className="mt-3 flex justify-end">
            <Button onClick={openOnPlatforms} disabled={!query.trim() || selected.size === 0} variant="outline" className="gap-2">
              <ExternalLink className="size-4" />
              Open on {selected.size || "selected"} platform{selected.size === 1 ? "" : "s"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
