"use client";

import { useState } from "react";
import { VideoCard } from "@/components/video-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { platforms, type Platform } from "@/lib/platforms";
import { Filter, TrendingUp, Clock, Sparkles, Globe, Flame } from "lucide-react";

interface MainFeedProps {
  onBrowsePlatform: (platform: Platform) => void;
}

const feedVideos = [
  {
    title: "Building the Future of Web Development with AI-Powered Tools",
    channel: "Tech Vision",
    platformId: "youtube",
    views: "2.4M",
    duration: "18:42",
    likes: "145K",
    timeAgo: "2h ago",
  },
  {
    title: "Inside the World's Largest Underground City",
    channel: "Explorer Dan",
    platformId: "dailymotion",
    views: "890K",
    duration: "24:15",
    likes: "67K",
    timeAgo: "5h ago",
  },
  {
    title: "Live: Championship Finals - Game 5",
    channel: "ESports Central",
    platformId: "twitch",
    views: "1.2M",
    duration: "LIVE",
    likes: "89K",
    timeAgo: "Live",
  },
  {
    title: "Cinematic Short Film: The Last Lighthouse",
    channel: "Studio Aether",
    platformId: "vimeo",
    views: "340K",
    duration: "12:08",
    likes: "28K",
    timeAgo: "1d ago",
  },
  {
    title: "The Mathematics Behind Music - Why Certain Notes Sound Beautiful",
    channel: "Science Unboxed",
    platformId: "nebula",
    views: "1.8M",
    duration: "22:30",
    likes: "120K",
    timeAgo: "3h ago",
  },
  {
    title: "Street Food Tour: Tokyo's Hidden Alleyways at Night",
    channel: "Food Wanderer",
    platformId: "bilibili",
    views: "567K",
    duration: "15:44",
    likes: "45K",
    timeAgo: "8h ago",
  },
  {
    title: "How Open Source Changed the World: A Documentary",
    channel: "Digital Freedom",
    platformId: "peertube",
    views: "234K",
    duration: "45:20",
    likes: "19K",
    timeAgo: "1d ago",
  },
  {
    title: "Reddit's Most Upvoted Videos This Week",
    channel: "Best of Reddit",
    platformId: "reddit-video",
    views: "3.1M",
    duration: "28:15",
    likes: "210K",
    timeAgo: "6h ago",
  },
  {
    title: "Decentralized Social Media: The Next Frontier",
    channel: "Crypto Insights",
    platformId: "odysee",
    views: "156K",
    duration: "19:30",
    likes: "12K",
    timeAgo: "12h ago",
  },
  {
    title: "K-Pop Dance Practice: New Choreography Breakdown",
    channel: "Dance Studio Seoul",
    platformId: "naver-tv",
    views: "2.1M",
    duration: "8:45",
    likes: "180K",
    timeAgo: "4h ago",
  },
  {
    title: "Anime Season Review: Winter's Hidden Gems",
    channel: "Otaku Central",
    platformId: "niconico",
    views: "445K",
    duration: "16:20",
    likes: "38K",
    timeAgo: "10h ago",
  },
  {
    title: "Breaking: Major Tech Announcement Livestream",
    channel: "Tech News Now",
    platformId: "x-video",
    views: "5.2M",
    duration: "LIVE",
    likes: "320K",
    timeAgo: "Live",
  },
  {
    title: "Bollywood Dance Tutorial for Beginners",
    channel: "Dance India",
    platformId: "jiocinema",
    views: "780K",
    duration: "20:15",
    likes: "55K",
    timeAgo: "1d ago",
  },
  {
    title: "African Wildlife Documentary: Serengeti at Dawn",
    channel: "Nature Africa",
    platformId: "showmax",
    views: "412K",
    duration: "35:40",
    likes: "32K",
    timeAgo: "2d ago",
  },
  {
    title: "Kick Boxing Championship Stream Highlights",
    channel: "Fight Night",
    platformId: "kick",
    views: "890K",
    duration: "42:10",
    likes: "67K",
    timeAgo: "14h ago",
  },
  {
    title: "Indonesian Cooking Masterclass: Rendang",
    channel: "Chef Nusantara",
    platformId: "vidio",
    views: "325K",
    duration: "25:30",
    likes: "24K",
    timeAgo: "1d ago",
  },
  {
    title: "Anime of the Year: Crunchyroll Exclusive Premiere",
    channel: "Crunchyroll",
    platformId: "crunchyroll",
    views: "1.5M",
    duration: "24:00",
    likes: "95K",
    timeAgo: "3h ago",
  },
  {
    title: "VK Clips: Top Viral Videos from Russia",
    channel: "VK Trending",
    platformId: "vk-video",
    views: "678K",
    duration: "15:30",
    likes: "42K",
    timeAgo: "7h ago",
  },
  {
    title: "Game Dev Stream: Creating a Physics Engine Live",
    channel: "IndieDevs",
    platformId: "trovo",
    views: "45K",
    duration: "LIVE",
    likes: "3.2K",
    timeAgo: "Live",
  },
  {
    title: "Chinese Drama: Season Finale Discussion",
    channel: "DramaCentral",
    platformId: "youku",
    views: "2.3M",
    duration: "45:00",
    likes: "156K",
    timeAgo: "5h ago",
  },
];

const feedFilters = [
  { label: "For You", icon: Sparkles },
  { label: "Trending", icon: TrendingUp },
  { label: "Latest", icon: Clock },
  { label: "Most Viewed", icon: Flame },
];

export function MainFeed({ onBrowsePlatform }: MainFeedProps) {
  const [activeFilter, setActiveFilter] = useState("For You");
  const [activePlatformFilter, setActivePlatformFilter] = useState<string | null>(null);

  const filteredVideos = activePlatformFilter
    ? feedVideos.filter((v) => v.platformId === activePlatformFilter)
    : feedVideos;

  const uniquePlatformIds = [...new Set(feedVideos.map((v) => v.platformId))];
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
            Content from {feedPlatforms.length} platforms across the globe
          </p>
        </div>
        <Badge variant="outline" className="gap-1 text-xs">
          <Globe className="size-3" />
          {filteredVideos.length} videos
        </Badge>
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
      </div>

      {/* Video grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredVideos.map((video, i) => {
          const platform = platforms.find((p) => p.id === video.platformId);
          if (!platform) return null;
          return (
            <div key={i} onClick={() => onBrowsePlatform(platform)} className="cursor-pointer">
              <VideoCard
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
              />
            </div>
          );
        })}
      </div>

      {/* Load more */}
      <div className="mt-8 flex justify-center">
        <Button variant="outline" size="lg" className="gap-2">
          <TrendingUp className="size-4" />
          Load More from All Platforms
        </Button>
      </div>
    </div>
  );
}
