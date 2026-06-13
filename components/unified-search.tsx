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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { platforms } from "@/lib/platforms";
import { searchAllPlatforms, Video } from "@/lib/search";
import {
  Search,
  TrendingUp,
  Clock,
  ExternalLink,
  ArrowRight,
  X,
  Loader2,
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
  const [activeTab, setActiveTab] = useState("youtube");
  const [results, setResults] = useState<any>({});
  const [loading, setLoading] = useState(false);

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

  const handleSearch = useCallback(async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const searchResults = await searchAllPlatforms(query, {
        platforms: ["youtube", "vimeo", "dailymotion"],
      });
      setResults(searchResults);
      console.log("[v0] Search results:", searchResults);
    } catch (error) {
      console.error("[v0] Search error:", error);
    } finally {
      setLoading(false);
    }
  }, [query]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl p-0 gap-0 overflow-hidden max-h-[90vh]" showCloseButton={false}>
        <DialogHeader className="sr-only">
          <DialogTitle>Search across all video platforms</DialogTitle>
        </DialogHeader>

        {/* Search input */}
        <div className="flex items-center gap-3 border-b border-border px-4 py-3 bg-card/50 sticky top-0 z-10">
          <Search className="size-5 shrink-0 text-muted-foreground" />
          <input
            placeholder="Search YouTube, Vimeo, Dailymotion..."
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
          <Button 
            onClick={handleSearch} 
            disabled={!query.trim() || loading}
            className="gap-2"
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Search className="size-4" />
            )}
            {loading ? "Searching..." : "Search"}
          </Button>
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Results section */}
        <ScrollArea className="flex-1">
          {query && Object.keys(results).length > 0 ? (
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="w-full rounded-none border-b border-border bg-card/50 p-0">
                {[
                  { id: "youtube", label: "YouTube", icon: "YT" },
                  { id: "vimeo", label: "Vimeo", icon: "VM" },
                  { id: "dailymotion", label: "Dailymotion", icon: "DM" },
                ].map((tab) => (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary"
                  >
                    <span className="text-xs font-medium">{tab.label}</span>
                    {results[tab.id]?.videos && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        ({results[tab.id].videos.length})
                      </span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>

              {/* YouTube results */}
              <TabsContent value="youtube" className="p-4 space-y-3">
                {results.youtube?.loading && (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="size-5 animate-spin text-primary" />
                  </div>
                )}
                {results.youtube?.error && (
                  <div className="text-sm text-destructive bg-destructive/10 p-3 rounded">
                    {results.youtube.error}
                  </div>
                )}
                {results.youtube?.videos?.length === 0 && !results.youtube?.loading && (
                  <div className="text-sm text-muted-foreground py-8 text-center">
                    No results found
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.youtube?.videos?.map((video: any) => (
                    <a
                      key={video.id}
                      href={video.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative overflow-hidden rounded-lg border border-border hover:border-primary bg-card transition-all"
                    >
                      <div className="relative aspect-video overflow-hidden bg-black">
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <ExternalLink className="size-6 text-white" />
                        </div>
                      </div>
                      <div className="p-3">
                        <h3 className="font-medium text-sm line-clamp-2 text-foreground">
                          {video.title}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-1">
                          {video.channelTitle}
                        </p>
                      </div>
                    </a>
                  ))}
                </div>
              </TabsContent>

              {/* Vimeo results */}
              <TabsContent value="vimeo" className="p-4 space-y-3">
                {results.vimeo?.loading && (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="size-5 animate-spin text-primary" />
                  </div>
                )}
                {results.vimeo?.error && (
                  <div className="text-sm text-destructive bg-destructive/10 p-3 rounded">
                    {results.vimeo.error}
                  </div>
                )}
                {results.vimeo?.videos?.length === 0 && !results.vimeo?.loading && (
                  <div className="text-sm text-muted-foreground py-8 text-center">
                    No results found
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.vimeo?.videos?.map((video: any) => (
                    <a
                      key={video.id}
                      href={video.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative overflow-hidden rounded-lg border border-border hover:border-primary bg-card transition-all"
                    >
                      <div className="relative aspect-video overflow-hidden bg-black">
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <ExternalLink className="size-6 text-white" />
                        </div>
                      </div>
                      <div className="p-3">
                        <h3 className="font-medium text-sm line-clamp-2 text-foreground">
                          {video.title}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-1">
                          {video.creatorName}
                        </p>
                      </div>
                    </a>
                  ))}
                </div>
              </TabsContent>

              {/* Dailymotion results */}
              <TabsContent value="dailymotion" className="p-4 space-y-3">
                {results.dailymotion?.loading && (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="size-5 animate-spin text-primary" />
                  </div>
                )}
                {results.dailymotion?.error && (
                  <div className="text-sm text-destructive bg-destructive/10 p-3 rounded">
                    {results.dailymotion.error}
                  </div>
                )}
                {results.dailymotion?.videos?.length === 0 && !results.dailymotion?.loading && (
                  <div className="text-sm text-muted-foreground py-8 text-center">
                    No results found
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.dailymotion?.videos?.map((video: any) => (
                    <a
                      key={video.id}
                      href={video.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative overflow-hidden rounded-lg border border-border hover:border-primary bg-card transition-all"
                    >
                      <div className="relative aspect-video overflow-hidden bg-black">
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <ExternalLink className="size-6 text-white" />
                        </div>
                      </div>
                      <div className="p-3">
                        <h3 className="font-medium text-sm line-clamp-2 text-foreground">
                          {video.title}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-1">
                          {video.creatorName}
                        </p>
                      </div>
                    </a>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
          ) : (
            <div className="p-8 text-center space-y-4">
              <div className="text-muted-foreground">
                {loading ? (
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="size-6 animate-spin" />
                    <p>Searching across platforms...</p>
                  </div>
                ) : (
                  <>
                    <p className="text-sm">Enter a search query and press Enter or click Search</p>
                    <div className="mt-4 space-y-2">
                      <p className="text-xs font-medium">Popular searches:</p>
                      <div className="flex flex-wrap justify-center gap-2">
                        {trendingSearches.slice(0, 4).map((t) => (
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
                  </>
                )}
              </div>
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
