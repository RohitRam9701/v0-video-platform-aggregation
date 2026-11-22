"use client";

import { useState, useEffect, useCallback } from "react";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { platforms } from "@/lib/platforms";
import { FALLBACK_SHORTS, type ShortVideo } from "@/lib/video-api";
import {
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Volume2,
  RefreshCw,
  Wifi,
} from "lucide-react";
import { cn } from "@/lib/utils";

const shortPlatforms = [
  "all",
  "tiktok",
  "instagram-reels",
  "youtube-shorts",
  "facebook-reels",
  "douyin",
  "snapchat-spotlight",
  "kwai",
  "josh",
  "kuaishou",
  "likee",
  "chingari",
  "moj",
];

export function ShortsSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [activePlatform, setActivePlatform] = useState("all");
  const [shorts, setShorts] = useState<ShortVideo[]>(FALLBACK_SHORTS);
  const [loading, setLoading] = useState(false);
  const [isLive, setIsLive] = useState(false);

  const fetchShorts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/videos?filter=trending");
      if (!res.ok) throw new Error("fetch failed");
      const data = await res.json();
      if (data.source === "live" && data.videos?.length > 0) {
        // Convert long-form videos into "short" card format
        const mapped: ShortVideo[] = data.videos.slice(0, 15).map((v: { id: string; title: string; channel: string; platformId: string; views: string; likes: string }) => ({
          id: v.id,
          title: v.title,
          creator: `@${v.channel.replace(/\s+/g, "_").toLowerCase()}`,
          platformId: v.platformId,
          likes: v.views,
          comments: v.likes,
          shares: v.likes,
          thumbnail: (v as { thumbnail?: string }).thumbnail,
          videoUrl: (v as { videoUrl?: string }).videoUrl,
        }));
        setShorts(mapped);
        setIsLive(true);
      }
    } catch {
      // keep fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchShorts();
  }, [fetchShorts]);

  const filteredShorts =
    activePlatform === "all"
      ? shorts
      : shorts.filter((v) => v.platformId === activePlatform);

  const currentShort = filteredShorts[activeIndex] || filteredShorts[0];
  const platform = platforms.find((p) => p.id === currentShort?.platformId);

  const goNext = () => {
    setActiveIndex((prev) =>
      prev < filteredShorts.length - 1 ? prev + 1 : 0
    );
  };

  const goPrev = () => {
    setActiveIndex((prev) =>
      prev > 0 ? prev - 1 : filteredShorts.length - 1
    );
  };

  return (
    <div className="flex h-full flex-col">
      {/* Platform filter bar */}
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center gap-2 mb-2">
          {isLive ? (
            <Badge variant="outline" className="gap-1 text-xs text-emerald-500 border-emerald-500/30">
              <Wifi className="size-3" />
              Trending videos (not real Shorts)
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1 text-xs text-amber-500 border-amber-500/30">
              Demo data
            </Badge>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={fetchShorts}
            disabled={loading}
            aria-label="Refresh shorts"
            className="ml-auto"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
        <ScrollArea className="w-full">
          <div className="flex items-center gap-2">
            {shortPlatforms.map((pId) => {
              const p = pId === "all" ? null : platforms.find((x) => x.id === pId);
              return (
                <Button
                  key={pId}
                  variant={activePlatform === pId ? "default" : "outline"}
                  size="sm"
                  className="shrink-0 gap-1.5"
                  onClick={() => {
                    setActivePlatform(pId);
                    setActiveIndex(0);
                  }}
                >
                  {p && (
                    <div
                      className="size-2 rounded-full"
                      style={{ backgroundColor: p.color }}
                    />
                  )}
                  {pId === "all" ? "All Shorts" : p?.name || pId}
                </Button>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      {/* Main shorts viewer */}
      <div className="flex flex-1 items-center justify-center gap-4 p-4">
        {/* Nav left */}
        <Button
          variant="outline"
          size="icon"
          className="hidden shrink-0 rounded-full md:flex"
          onClick={goPrev}
          aria-label="Previous short"
        >
          <ChevronLeft className="size-5" />
        </Button>

        {/* Phone frame */}
        <div className="relative flex h-full max-h-[700px] w-full max-w-[400px] flex-col overflow-hidden rounded-3xl border-2 border-border bg-card shadow-2xl">
          {/* Content area with gradient */}
          <div className="relative flex flex-1 flex-col">
            {/* Abstract background / Real thumbnail */}
            {currentShort?.thumbnail ? (
              <img
                src={currentShort.thumbnail}
                alt={currentShort.title}
                className="absolute inset-0 size-full object-cover"
              />
            ) : (
              <div
                className="absolute inset-0 opacity-30"
                style={{
                  background: `radial-gradient(ellipse at 30% 50%, ${platform?.color || "#333"}40, transparent 70%), radial-gradient(ellipse at 70% 80%, ${platform?.color || "#333"}20, transparent 60%)`,
                }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background/90" />

            {/* Platform badge */}
            {platform && (
              <div className="absolute left-4 top-4 z-10">
                <Badge
                  className="border-0 text-xs font-bold backdrop-blur-sm"
                  style={{
                    backgroundColor: platform.color + "40",
                    color: platform.color === "#010101" || platform.color === "#000000" ? "#ccc" : platform.color,
                  }}
                >
                  {platform.icon} {platform.name}
                </Badge>
              </div>
            )}

            {/* Volume icon */}
            <div className="absolute right-4 top-4 z-10">
              <Button variant="ghost" size="icon-sm" className="rounded-full bg-background/20 backdrop-blur-sm" aria-label="Toggle volume">
                <Volume2 className="size-4" />
              </Button>
            </div>

            {/* Center play visual */}
            <div className="flex flex-1 items-center justify-center">
              <div className="flex size-20 items-center justify-center rounded-full border-2 border-foreground/20">
                <div className="size-0 border-y-[12px] border-l-[20px] border-y-transparent border-l-foreground/60 ml-1.5" />
              </div>
            </div>

            {/* Bottom info */}
            <div className="relative z-10 p-4">
              <p className="mb-1 text-sm font-bold text-foreground">
                {currentShort?.creator}
              </p>
              <p className="mb-4 text-sm text-foreground/80">
                {currentShort?.title}
              </p>

              {/* Progress bar */}
              <div className="h-0.5 w-full rounded-full bg-foreground/20">
                <div className="h-full w-1/3 rounded-full bg-primary" />
              </div>
            </div>
          </div>

          {/* Action buttons on the side */}
          <div className="absolute bottom-24 right-3 z-10 flex flex-col items-center gap-5">
            {[
              { icon: Heart, count: currentShort?.likes },
              { icon: MessageCircle, count: currentShort?.comments },
              { icon: Share2, count: currentShort?.shares },
              { icon: Bookmark, count: "" },
            ].map((action, i) => (
              <button
                key={i}
                className="flex flex-col items-center gap-1 text-foreground/80 transition-colors hover:text-foreground"
              >
                <div className="flex size-10 items-center justify-center rounded-full bg-background/20 backdrop-blur-sm">
                  <action.icon className="size-5" />
                </div>
                {action.count && (
                  <span className="text-[10px] font-medium">{action.count}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Nav right */}
        <Button
          variant="outline"
          size="icon"
          className="hidden shrink-0 rounded-full md:flex"
          onClick={goNext}
          aria-label="Next short"
        >
          <ChevronRight className="size-5" />
        </Button>
      </div>

      {/* Thumbnail strip at bottom */}
      <div className="border-t border-border bg-card/50 p-3">
        <ScrollArea className="w-full">
          <div className="flex items-center gap-2">
            {filteredShorts.map((short, i) => {
              const sp = platforms.find((p) => p.id === short.platformId);
              return (
                <button
                  key={i}
                  onClick={() => setActiveIndex(i)}
                  className={cn(
                    "flex shrink-0 flex-col items-start gap-1 rounded-lg border p-2 transition-all",
                    i === activeIndex
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-muted-foreground/30"
                  )}
                  style={{ width: 140 }}
                >
                  <div className="flex items-center gap-1.5">
                    <div
                      className="size-1.5 rounded-full"
                      style={{ backgroundColor: sp?.color }}
                    />
                    <span className="text-[10px] text-muted-foreground">
                      {sp?.name}
                    </span>
                  </div>
                  <span className="line-clamp-1 text-xs font-medium text-foreground">
                    {short.title}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {short.creator}
                  </span>
                </button>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </div>
  );
}
