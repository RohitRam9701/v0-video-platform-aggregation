"use client";

import { useState } from "react";
import { VideoCard } from "@/components/video-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { platforms, type Platform } from "@/lib/platforms";
import { Filter, TrendingUp, Clock, Sparkles } from "lucide-react";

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
    title: "The Mathematics Behind Music - Why Certain Notes Sound Beautiful Together",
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
    title: "Reddit's Most Upvoted Videos This Week Compilation",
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
    title: "Anime Review: Winter Season's Hidden Gem",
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
    title: "Indonesian Cooking Masterclass: Rendang from Scratch",
    channel: "Chef Nusantara",
    platformId: "vidio",
    views: "325K",
    duration: "25:30",
    likes: "24K",
    timeAgo: "1d ago",
  },
];

const feedFilters = [
  { label: "Trending", icon: TrendingUp },
  { label: "Latest", icon: Clock },
  { label: "For You", icon: Sparkles },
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
      {/* Filters row */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Filter className="size-4 text-muted-foreground" />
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
        <div className="mx-2 h-5 w-px bg-border" />
        <Button
          variant={activePlatformFilter === null ? "secondary" : "outline"}
          size="sm"
          onClick={() => setActivePlatformFilter(null)}
        >
          All Platforms
        </Button>
        {feedPlatforms.slice(0, 6).map((p) => (
          <Button
            key={p.id}
            variant={activePlatformFilter === p.id ? "secondary" : "ghost"}
            size="sm"
            className="gap-1.5"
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

      {/* Video grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredVideos.map((video, i) => {
          const platform = platforms.find((p) => p.id === video.platformId);
          if (!platform) return null;
          return (
            <div key={i} onClick={() => onBrowsePlatform(platform)}>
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
        <Button variant="outline" size="lg">
          Load More from All Platforms
        </Button>
      </div>
    </div>
  );
}
