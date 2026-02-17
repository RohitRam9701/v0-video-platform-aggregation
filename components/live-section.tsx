"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { platforms } from "@/lib/platforms";
import {
  Radio,
  Users,
  Eye,
  MessageCircle,
  Volume2,
  Maximize2,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

const liveStreams = [
  {
    title: "Championship Finals - Game 5 [EN]",
    streamer: "ESports Central",
    platformId: "twitch",
    viewers: "1.2M",
    category: "Esports",
    isLive: true,
    startedAgo: "3h 24m",
  },
  {
    title: "24/7 Lofi Hip Hop Radio - Beats to Relax/Study",
    streamer: "ChillBeats",
    platformId: "youtube",
    viewers: "48K",
    category: "Music",
    isLive: true,
    startedAgo: "12d",
  },
  {
    title: "Late Night Coding Session - Building a Game Engine",
    streamer: "DevStream",
    platformId: "kick",
    viewers: "15K",
    category: "Software Dev",
    isLive: true,
    startedAgo: "5h 12m",
  },
  {
    title: "Pro League Season 8 - Semifinals",
    streamer: "Gaming Central",
    platformId: "afreecatv",
    viewers: "890K",
    category: "Gaming",
    isLive: true,
    startedAgo: "2h 45m",
  },
  {
    title: "Cooking Live: Authentic Ramen from Scratch",
    streamer: "Chef Takeshi",
    platformId: "bilibili",
    viewers: "234K",
    category: "Cooking",
    isLive: true,
    startedAgo: "1h 30m",
  },
  {
    title: "Concert Live: Indie Band Tour 2026",
    streamer: "MusicLive",
    platformId: "facebook-watch",
    viewers: "67K",
    category: "Music",
    isLive: true,
    startedAgo: "45m",
  },
  {
    title: "Tech News Roundup - Live Discussion",
    streamer: "TechTalk",
    platformId: "x-video",
    viewers: "125K",
    category: "Technology",
    isLive: true,
    startedAgo: "1h 15m",
  },
  {
    title: "Anime Watch Party - New Season Premiere",
    streamer: "AnimeFans",
    platformId: "niconico",
    viewers: "445K",
    category: "Anime",
    isLive: true,
    startedAgo: "2h 10m",
  },
  {
    title: "Boxing Championship Undercard Fights",
    streamer: "FightZone",
    platformId: "rumble",
    viewers: "320K",
    category: "Sports",
    isLive: true,
    startedAgo: "4h 30m",
  },
  {
    title: "K-Pop Fan Meeting Special",
    streamer: "KpopLive",
    platformId: "vlive",
    viewers: "1.8M",
    category: "K-Pop",
    isLive: true,
    startedAgo: "30m",
  },
  {
    title: "Mobile Gaming Tournament Finals",
    streamer: "MobileESports",
    platformId: "nimo-tv",
    viewers: "78K",
    category: "Gaming",
    isLive: true,
    startedAgo: "1h 45m",
  },
  {
    title: "Game Dev Marathon - 48 Hour Challenge",
    streamer: "IndieDevs",
    platformId: "trovo",
    viewers: "12K",
    category: "Software Dev",
    isLive: true,
    startedAgo: "18h",
  },
];

const liveCategories = [
  "All",
  "Gaming",
  "Esports",
  "Music",
  "Cooking",
  "Technology",
  "Sports",
  "Anime",
  "K-Pop",
  "Software Dev",
  "Just Chatting",
];

const livePlatformFilters = [
  "all",
  "twitch",
  "youtube",
  "kick",
  "bilibili",
  "afreecatv",
  "niconico",
  "facebook-watch",
  "x-video",
  "rumble",
  "trovo",
  "nimo-tv",
];

export function LiveSection() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [activePlatform, setActivePlatform] = useState("all");
  const [selectedStream, setSelectedStream] = useState(0);

  const filteredStreams = liveStreams.filter((s) => {
    if (activeCategory !== "All" && s.category !== activeCategory) return false;
    if (activePlatform !== "all" && s.platformId !== activePlatform) return false;
    return true;
  });

  const currentStream = filteredStreams[selectedStream] || filteredStreams[0];
  const currentPlatform = currentStream
    ? platforms.find((p) => p.id === currentStream.platformId)
    : null;

  return (
    <div className="flex h-full flex-col">
      {/* Top filter bar */}
      <div className="border-b border-border px-4 py-3 space-y-2">
        {/* Category filters */}
        <ScrollArea className="w-full">
          <div className="flex items-center gap-2">
            <Radio className="size-4 text-destructive shrink-0 animate-pulse" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider shrink-0 mr-2">
              Live Now
            </span>
            {liveCategories.map((cat) => (
              <Button
                key={cat}
                variant={activeCategory === cat ? "default" : "outline"}
                size="sm"
                className="shrink-0"
                onClick={() => {
                  setActiveCategory(cat);
                  setSelectedStream(0);
                }}
              >
                {cat}
              </Button>
            ))}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        {/* Platform filters */}
        <ScrollArea className="w-full">
          <div className="flex items-center gap-2">
            {livePlatformFilters.map((pId) => {
              const p = pId === "all" ? null : platforms.find((x) => x.id === pId);
              return (
                <Button
                  key={pId}
                  variant={activePlatform === pId ? "secondary" : "ghost"}
                  size="sm"
                  className="shrink-0 gap-1.5 text-xs"
                  onClick={() => {
                    setActivePlatform(pId);
                    setSelectedStream(0);
                  }}
                >
                  {p && (
                    <div
                      className="size-2 rounded-full"
                      style={{ backgroundColor: p.color }}
                    />
                  )}
                  {pId === "all" ? "All Platforms" : p?.name || pId}
                </Button>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Featured stream */}
        <div className="flex-1 flex flex-col">
          {currentStream && currentPlatform ? (
            <>
              {/* Stream preview */}
              <div className="relative flex-1 min-h-0">
                <div
                  className="absolute inset-0"
                  style={{
                    background: `radial-gradient(ellipse at 30% 40%, ${currentPlatform.color}30, transparent 60%), radial-gradient(ellipse at 70% 70%, ${currentPlatform.color}15, transparent 50%), linear-gradient(to bottom, oklch(0.07 0.005 270), oklch(0.10 0.006 270))`,
                  }}
                />

                {/* Live indicator */}
                <div className="absolute left-4 top-4 z-10 flex items-center gap-2">
                  <Badge className="bg-destructive text-destructive-foreground border-0 gap-1.5 animate-pulse">
                    <Radio className="size-3" />
                    LIVE
                  </Badge>
                  <Badge
                    className="border-0 text-xs font-bold backdrop-blur-sm"
                    style={{
                      backgroundColor: currentPlatform.color + "40",
                      color:
                        currentPlatform.color === "#010101" ||
                        currentPlatform.color === "#000000"
                          ? "#ccc"
                          : currentPlatform.color,
                    }}
                  >
                    {currentPlatform.icon} {currentPlatform.name}
                  </Badge>
                </div>

                {/* Stream info overlay */}
                <div className="absolute bottom-0 left-0 right-0 z-10 bg-gradient-to-t from-background via-background/80 to-transparent p-6 pt-16">
                  <h2 className="text-xl font-bold text-foreground mb-1">
                    {currentStream.title}
                  </h2>
                  <p className="text-sm text-muted-foreground mb-3">
                    {currentStream.streamer}
                  </p>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Eye className="size-3.5" />
                      {currentStream.viewers} watching
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Users className="size-3.5" />
                      {currentStream.category}
                    </span>
                    <span>Started {currentStream.startedAgo} ago</span>
                  </div>
                </div>

                {/* Center play */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="flex size-20 items-center justify-center rounded-full border-2 border-foreground/20 bg-background/10 backdrop-blur-sm">
                    <div className="size-0 border-y-[14px] border-l-[22px] border-y-transparent border-l-foreground/60 ml-1.5" />
                  </div>
                </div>

                {/* Controls */}
                <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-full bg-background/20 backdrop-blur-sm"
                    aria-label="Toggle volume"
                  >
                    <Volume2 className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-full bg-background/20 backdrop-blur-sm"
                    aria-label="Toggle chat"
                  >
                    <MessageCircle className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-full bg-background/20 backdrop-blur-sm"
                    aria-label="Fullscreen"
                  >
                    <Maximize2 className="size-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-muted-foreground">
              No live streams found for this filter
            </div>
          )}
        </div>

        {/* Stream list sidebar */}
        <div className="hidden w-80 flex-col border-l border-border lg:flex">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-sm font-semibold text-foreground">
              Live Streams
            </span>
            <Badge variant="secondary" className="text-xs">
              {filteredStreams.length}
            </Badge>
          </div>
          <ScrollArea className="flex-1">
            <div className="p-2 space-y-1">
              {filteredStreams.map((stream, i) => {
                const sp = platforms.find((p) => p.id === stream.platformId);
                return (
                  <button
                    key={i}
                    onClick={() => setSelectedStream(i)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-lg p-3 text-left transition-colors",
                      i === selectedStream
                        ? "bg-primary/10 border border-primary/20"
                        : "hover:bg-accent/50 border border-transparent"
                    )}
                  >
                    {/* Thumbnail */}
                    <div
                      className="relative size-14 shrink-0 rounded-lg overflow-hidden"
                      style={{
                        background: `linear-gradient(135deg, ${sp?.color}30, oklch(0.12 0.006 270))`,
                      }}
                    >
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-[8px] font-bold" style={{ color: sp?.color }}>
                          {sp?.icon}
                        </div>
                      </div>
                      <div className="absolute bottom-0.5 left-0.5">
                        <div className="flex items-center gap-0.5 rounded bg-destructive/90 px-1 py-0.5 text-[8px] font-bold text-destructive-foreground">
                          <Radio className="size-1.5" />
                          LIVE
                        </div>
                      </div>
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground line-clamp-2 leading-snug">
                        {stream.title}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        {stream.streamer}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                          <Eye className="size-2.5" />
                          {stream.viewers}
                        </span>
                        <Badge variant="secondary" className="text-[8px] px-1 py-0">
                          {stream.category}
                        </Badge>
                      </div>
                    </div>

                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground mt-1" />
                  </button>
                );
              })}
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
