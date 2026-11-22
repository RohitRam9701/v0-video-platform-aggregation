/**
 * Video API fetching layer.
 * Fetches real video data from free, public APIs:
 *   - Invidious (YouTube proxy)
 *   - Dailymotion
 *   - PeerTube
 * Falls back to curated mock data when APIs are unavailable.
 */

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

export interface Video {
  id: string;
  title: string;
  channel: string;
  platformId: string;
  views: string;
  duration: string;
  likes: string;
  timeAgo: string;
  thumbnail?: string;
  videoUrl?: string;
  /** Raw view count, used for sorting (not displayed). */
  viewCount?: number;
  /** Publish time in unix seconds, used for sorting (not displayed). */
  publishedAt?: number;
}

export interface ShortVideo {
  id: string;
  title: string;
  creator: string;
  platformId: string;
  likes: string;
  comments: string;
  shares: string;
  thumbnail?: string;
  videoUrl?: string;
}

export interface LiveStream {
  id: string;
  title: string;
  streamer: string;
  platformId: string;
  viewers: string;
  category: string;
  isLive: boolean;
  startedAgo: string;
  thumbnail?: string;
  videoUrl?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function formatDuration(seconds: number): string {
  if (seconds <= 0) return "LIVE";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function timeAgo(unixSeconds: number): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return `${Math.floor(diff / 604800)}w ago`;
}

// ---------------------------------------------------------------------------
// Invidious (YouTube proxy) — multiple instances for resilience
// ---------------------------------------------------------------------------

const INVIDIOUS_INSTANCES = [
  "https://vid.puffyan.us",
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
  "https://inv.tux.pizza",
];

async function invidiousFetch<T>(path: string, signal?: AbortSignal): Promise<T | null> {
  for (const base of INVIDIOUS_INSTANCES) {
    try {
      const res = await fetch(`${base}${path}`, {
        signal,
        headers: { Accept: "application/json" },
        next: { revalidate: 300 },
      });
      if (res.ok) return (await res.json()) as T;
    } catch {
      // try next instance
    }
  }
  return null;
}

interface InvidiousVideo {
  videoId: string;
  title: string;
  author: string;
  viewCount: number;
  lengthSeconds: number;
  likeCount?: number;
  published: number;
  videoThumbnails: { quality: string; url: string }[];
  liveNow?: boolean;
}

function invToVideo(v: InvidiousVideo): Video {
  const thumb = v.videoThumbnails?.find((t) => t.quality === "medium")?.url
    || v.videoThumbnails?.[0]?.url;
  return {
    id: v.videoId,
    title: v.title,
    channel: v.author,
    platformId: "youtube",
    views: formatViews(v.viewCount ?? 0),
    duration: v.liveNow ? "LIVE" : formatDuration(v.lengthSeconds ?? 0),
    likes: formatViews(v.likeCount ?? 0),
    timeAgo: v.published ? timeAgo(v.published) : "",
    thumbnail: thumb,
    videoUrl: `https://www.youtube.com/watch?v=${v.videoId}`,
    viewCount: v.viewCount ?? 0,
    publishedAt: v.published || undefined,
  };
}

export async function fetchYouTubeTrending(signal?: AbortSignal): Promise<Video[]> {
  const data = await invidiousFetch<InvidiousVideo[]>("/api/v1/trending?type=default", signal);
  if (!data) return [];
  return data.slice(0, 25).map(invToVideo);
}

export async function fetchYouTubePopular(signal?: AbortSignal): Promise<Video[]> {
  const data = await invidiousFetch<InvidiousVideo[]>("/api/v1/popular", signal);
  if (!data) return [];
  return data.slice(0, 25).map(invToVideo);
}

export async function searchYouTube(query: string, signal?: AbortSignal): Promise<Video[]> {
  const data = await invidiousFetch<InvidiousVideo[]>(
    `/api/v1/search?q=${encodeURIComponent(query)}&type=video`,
    signal,
  );
  if (!data) return [];
  return data.filter((d) => d.videoId).slice(0, 20).map(invToVideo);
}

// ---------------------------------------------------------------------------
// Dailymotion — public API (no key required)
// ---------------------------------------------------------------------------

interface DailymotionVideo {
  id: string;
  title: string;
  "owner.screenname"?: string;
  views_total: number;
  duration: number;
  thumbnail_240_url?: string;
  created_time: number;
  likes_total?: number;
}

interface DailymotionResponse {
  list: DailymotionVideo[];
}

const DM_FIELDS = "id,title,owner.screenname,views_total,duration,thumbnail_240_url,created_time,likes_total";

function dmToVideo(v: DailymotionVideo): Video {
  return {
    id: v.id,
    title: v.title,
    channel: v["owner.screenname"] ?? "Unknown",
    platformId: "dailymotion",
    views: formatViews(v.views_total ?? 0),
    duration: formatDuration(v.duration ?? 0),
    likes: formatViews(v.likes_total ?? 0),
    timeAgo: v.created_time ? timeAgo(v.created_time) : "",
    thumbnail: v.thumbnail_240_url,
    videoUrl: `https://www.dailymotion.com/video/${v.id}`,
    viewCount: v.views_total ?? 0,
    publishedAt: v.created_time || undefined,
  };
}

export async function fetchDailymotionTrending(signal?: AbortSignal): Promise<Video[]> {
  try {
    const res = await fetch(
      `https://api.dailymotion.com/videos?fields=${DM_FIELDS}&sort=trending&limit=15`,
      { signal, next: { revalidate: 300 } },
    );
    if (!res.ok) return [];
    const data: DailymotionResponse = await res.json();
    return data.list.map(dmToVideo);
  } catch {
    return [];
  }
}

export async function searchDailymotion(query: string, signal?: AbortSignal): Promise<Video[]> {
  try {
    const res = await fetch(
      `https://api.dailymotion.com/videos?fields=${DM_FIELDS}&search=${encodeURIComponent(query)}&limit=15`,
      { signal, next: { revalidate: 60 } },
    );
    if (!res.ok) return [];
    const data: DailymotionResponse = await res.json();
    return data.list.map(dmToVideo);
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// PeerTube — public federation API
// ---------------------------------------------------------------------------

interface PeerTubeVideo {
  uuid: string;
  name: string;
  channel?: { displayName: string };
  account?: { displayName: string };
  views: number;
  duration: number;
  likes?: number;
  publishedAt: string;
  thumbnailPath?: string;
  previewPath?: string;
  isLive?: boolean;
}

interface PeerTubeResponse {
  data: PeerTubeVideo[];
}

const PEERTUBE_INSTANCE = "https://videos.joinpeertube.org";

function ptToVideo(v: PeerTubeVideo): Video {
  const thumb = v.previewPath
    ? `${PEERTUBE_INSTANCE}${v.previewPath}`
    : v.thumbnailPath
      ? `${PEERTUBE_INSTANCE}${v.thumbnailPath}`
      : undefined;
  return {
    id: v.uuid,
    title: v.name,
    channel: v.channel?.displayName ?? v.account?.displayName ?? "Unknown",
    platformId: "peertube",
    views: formatViews(v.views ?? 0),
    duration: v.isLive ? "LIVE" : formatDuration(v.duration ?? 0),
    likes: formatViews(v.likes ?? 0),
    timeAgo: v.publishedAt ? timeAgo(Math.floor(new Date(v.publishedAt).getTime() / 1000)) : "",
    thumbnail: thumb,
    videoUrl: `${PEERTUBE_INSTANCE}/w/${v.uuid}`,
    viewCount: v.views ?? 0,
    publishedAt: v.publishedAt ? Math.floor(new Date(v.publishedAt).getTime() / 1000) : undefined,
  };
}

export async function fetchPeerTubeTrending(signal?: AbortSignal): Promise<Video[]> {
  try {
    const res = await fetch(
      `${PEERTUBE_INSTANCE}/api/v1/videos?count=15&sort=-trending`,
      { signal, next: { revalidate: 300 } },
    );
    if (!res.ok) return [];
    const data: PeerTubeResponse = await res.json();
    return data.data.map(ptToVideo);
  } catch {
    return [];
  }
}

export async function searchPeerTube(query: string, signal?: AbortSignal): Promise<Video[]> {
  try {
    const res = await fetch(
      `${PEERTUBE_INSTANCE}/api/v1/search/videos?search=${encodeURIComponent(query)}&count=10`,
      { signal, next: { revalidate: 60 } },
    );
    if (!res.ok) return [];
    const data: PeerTubeResponse = await res.json();
    return data.data.map(ptToVideo);
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Aggregated fetchers
// ---------------------------------------------------------------------------

export async function fetchTrendingVideos(signal?: AbortSignal): Promise<Video[]> {
  const results = await Promise.allSettled([
    fetchYouTubeTrending(signal),
    fetchDailymotionTrending(signal),
    fetchPeerTubeTrending(signal),
  ]);

  const videos: Video[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") videos.push(...r.value);
  }

  // Interleave platforms for variety
  if (videos.length > 0) {
    return shuffleByPlatform(videos);
  }
  return [];
}

export async function fetchPopularVideos(signal?: AbortSignal): Promise<Video[]> {
  const results = await Promise.allSettled([
    fetchYouTubePopular(signal),
    fetchDailymotionTrending(signal),
    fetchPeerTubeTrending(signal),
  ]);
  const videos: Video[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") videos.push(...r.value);
  }
  return videos.sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0));
}

export async function fetchLatestVideos(signal?: AbortSignal): Promise<Video[]> {
  const videos = await fetchTrendingVideos(signal);
  return [...videos].sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));
}

export async function searchAllPlatforms(query: string, signal?: AbortSignal): Promise<Video[]> {
  const results = await Promise.allSettled([
    searchYouTube(query, signal),
    searchDailymotion(query, signal),
    searchPeerTube(query, signal),
  ]);

  const videos: Video[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") videos.push(...r.value);
  }

  return shuffleByPlatform(videos);
}

/** Interleave videos from different platforms so the feed feels diverse. */
function shuffleByPlatform(videos: Video[]): Video[] {
  const byPlatform = new Map<string, Video[]>();
  for (const v of videos) {
    const arr = byPlatform.get(v.platformId) ?? [];
    arr.push(v);
    byPlatform.set(v.platformId, arr);
  }

  const result: Video[] = [];
  const iterators = [...byPlatform.values()].map((arr) => ({ arr, idx: 0 }));
  let added = true;
  while (added) {
    added = false;
    for (const it of iterators) {
      if (it.idx < it.arr.length) {
        result.push(it.arr[it.idx]);
        it.idx++;
        added = true;
      }
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Mock / fallback data
// ---------------------------------------------------------------------------

export const FALLBACK_FEED_VIDEOS: Video[] = [
  {
    id: "mock-yt-1",
    title: "Building the Future of Web Development with AI-Powered Tools",
    channel: "Tech Vision",
    platformId: "youtube",
    views: "2.4M",
    duration: "18:42",
    likes: "145K",
    timeAgo: "2h ago",
    videoUrl: "https://www.youtube.com",
  },
  {
    id: "mock-dm-1",
    title: "Inside the World's Largest Underground City",
    channel: "Explorer Dan",
    platformId: "dailymotion",
    views: "890K",
    duration: "24:15",
    likes: "67K",
    timeAgo: "5h ago",
    videoUrl: "https://www.dailymotion.com",
  },
  {
    id: "mock-tw-1",
    title: "Live: Championship Finals - Game 5",
    channel: "ESports Central",
    platformId: "twitch",
    views: "1.2M",
    duration: "LIVE",
    likes: "89K",
    timeAgo: "Live",
    videoUrl: "https://www.twitch.tv",
  },
  {
    id: "mock-vm-1",
    title: "Cinematic Short Film: The Last Lighthouse",
    channel: "Studio Aether",
    platformId: "vimeo",
    views: "340K",
    duration: "12:08",
    likes: "28K",
    timeAgo: "1d ago",
    videoUrl: "https://vimeo.com",
  },
  {
    id: "mock-nb-1",
    title: "The Mathematics Behind Music - Why Certain Notes Sound Beautiful",
    channel: "Science Unboxed",
    platformId: "nebula",
    views: "1.8M",
    duration: "22:30",
    likes: "120K",
    timeAgo: "3h ago",
  },
  {
    id: "mock-bl-1",
    title: "Street Food Tour: Tokyo's Hidden Alleyways at Night",
    channel: "Food Wanderer",
    platformId: "bilibili",
    views: "567K",
    duration: "15:44",
    likes: "45K",
    timeAgo: "8h ago",
    videoUrl: "https://www.bilibili.com",
  },
  {
    id: "mock-pt-1",
    title: "How Open Source Changed the World: A Documentary",
    channel: "Digital Freedom",
    platformId: "peertube",
    views: "234K",
    duration: "45:20",
    likes: "19K",
    timeAgo: "1d ago",
    videoUrl: "https://joinpeertube.org",
  },
  {
    id: "mock-rd-1",
    title: "Reddit's Most Upvoted Videos This Week",
    channel: "Best of Reddit",
    platformId: "reddit-video",
    views: "3.1M",
    duration: "28:15",
    likes: "210K",
    timeAgo: "6h ago",
    videoUrl: "https://www.reddit.com",
  },
  {
    id: "mock-od-1",
    title: "Decentralized Social Media: The Next Frontier",
    channel: "Crypto Insights",
    platformId: "odysee",
    views: "156K",
    duration: "19:30",
    likes: "12K",
    timeAgo: "12h ago",
    videoUrl: "https://odysee.com",
  },
  {
    id: "mock-nv-1",
    title: "K-Pop Dance Practice: New Choreography Breakdown",
    channel: "Dance Studio Seoul",
    platformId: "naver-tv",
    views: "2.1M",
    duration: "8:45",
    likes: "180K",
    timeAgo: "4h ago",
    videoUrl: "https://tv.naver.com",
  },
  {
    id: "mock-nc-1",
    title: "Anime Season Review: Winter's Hidden Gems",
    channel: "Otaku Central",
    platformId: "niconico",
    views: "445K",
    duration: "16:20",
    likes: "38K",
    timeAgo: "10h ago",
    videoUrl: "https://www.nicovideo.jp",
  },
  {
    id: "mock-xv-1",
    title: "Breaking: Major Tech Announcement Livestream",
    channel: "Tech News Now",
    platformId: "x-video",
    views: "5.2M",
    duration: "LIVE",
    likes: "320K",
    timeAgo: "Live",
    videoUrl: "https://x.com",
  },
  {
    id: "mock-jc-1",
    title: "Bollywood Dance Tutorial for Beginners",
    channel: "Dance India",
    platformId: "jiocinema",
    views: "780K",
    duration: "20:15",
    likes: "55K",
    timeAgo: "1d ago",
    videoUrl: "https://www.jiocinema.com",
  },
  {
    id: "mock-sm-1",
    title: "African Wildlife Documentary: Serengeti at Dawn",
    channel: "Nature Africa",
    platformId: "showmax",
    views: "412K",
    duration: "35:40",
    likes: "32K",
    timeAgo: "2d ago",
    videoUrl: "https://www.showmax.com",
  },
  {
    id: "mock-kk-1",
    title: "Kick Boxing Championship Stream Highlights",
    channel: "Fight Night",
    platformId: "kick",
    views: "890K",
    duration: "42:10",
    likes: "67K",
    timeAgo: "14h ago",
    videoUrl: "https://kick.com",
  },
  {
    id: "mock-vi-1",
    title: "Indonesian Cooking Masterclass: Rendang",
    channel: "Chef Nusantara",
    platformId: "vidio",
    views: "325K",
    duration: "25:30",
    likes: "24K",
    timeAgo: "1d ago",
    videoUrl: "https://www.vidio.com",
  },
  {
    id: "mock-cr-1",
    title: "Anime of the Year: Crunchyroll Exclusive Premiere",
    channel: "Crunchyroll",
    platformId: "crunchyroll",
    views: "1.5M",
    duration: "24:00",
    likes: "95K",
    timeAgo: "3h ago",
    videoUrl: "https://www.crunchyroll.com",
  },
  {
    id: "mock-vk-1",
    title: "VK Clips: Top Viral Videos from Russia",
    channel: "VK Trending",
    platformId: "vk-video",
    views: "678K",
    duration: "15:30",
    likes: "42K",
    timeAgo: "7h ago",
    videoUrl: "https://vk.com/video",
  },
  {
    id: "mock-tr-1",
    title: "Game Dev Stream: Creating a Physics Engine Live",
    channel: "IndieDevs",
    platformId: "trovo",
    views: "45K",
    duration: "LIVE",
    likes: "3.2K",
    timeAgo: "Live",
    videoUrl: "https://trovo.live",
  },
  {
    id: "mock-yk-1",
    title: "Chinese Drama: Season Finale Discussion",
    channel: "DramaCentral",
    platformId: "youku",
    views: "2.3M",
    duration: "45:00",
    likes: "156K",
    timeAgo: "5h ago",
    videoUrl: "https://www.youku.com",
  },
];

export const FALLBACK_SHORTS: ShortVideo[] = [
  { id: "s1", title: "Wait for the ending... mind blown", creator: "@creative_minds", platformId: "tiktok", likes: "4.2M", comments: "32K", shares: "120K" },
  { id: "s2", title: "POV: When the beat drops perfectly", creator: "@beat_master", platformId: "instagram-reels", likes: "2.8M", comments: "18K", shares: "85K" },
  { id: "s3", title: "Life hack you never knew you needed", creator: "@lifehacks101", platformId: "youtube-shorts", likes: "6.1M", comments: "45K", shares: "200K" },
  { id: "s4", title: "This cat has better dance moves than me", creator: "@funnyanimals", platformId: "facebook-reels", likes: "1.5M", comments: "12K", shares: "67K" },
  { id: "s5", title: "Cooking ramen in 30 seconds flat", creator: "@speedchef", platformId: "douyin", likes: "8.3M", comments: "56K", shares: "310K" },
  { id: "s6", title: "Sunset timelapse from 50 countries", creator: "@worldtraveler", platformId: "snapchat-spotlight", likes: "3.7M", comments: "28K", shares: "95K" },
  { id: "s7", title: "How I make $10K/month from home", creator: "@hustlegrind", platformId: "kwai", likes: "1.2M", comments: "9K", shares: "45K" },
  { id: "s8", title: "The most satisfying pottery video ever", creator: "@artisan_clay", platformId: "tiktok", likes: "5.5M", comments: "38K", shares: "150K" },
  { id: "s9", title: "Indian street food you must try", creator: "@streetfoodie", platformId: "josh", likes: "2.1M", comments: "15K", shares: "78K" },
  { id: "s10", title: "Dance challenge gone wrong (hilarious)", creator: "@dancefails", platformId: "instagram-reels", likes: "7.8M", comments: "62K", shares: "280K" },
  { id: "s11", title: "Mini science experiment at home", creator: "@sciencefun", platformId: "youtube-shorts", likes: "3.4M", comments: "22K", shares: "110K" },
  { id: "s12", title: "K-pop idol spotted at cafe", creator: "@kpopfan", platformId: "kuaishou", likes: "4.8M", comments: "40K", shares: "190K" },
  { id: "s13", title: "AI special effects tutorial", creator: "@effectsmaster", platformId: "likee", likes: "1.9M", comments: "14K", shares: "72K" },
  { id: "s14", title: "Desi comedy sketch goes viral", creator: "@funnybhaiya", platformId: "chingari", likes: "3.2M", comments: "25K", shares: "130K" },
  { id: "s15", title: "Punjabi folk dance mashup", creator: "@bhangra_kings", platformId: "moj", likes: "2.7M", comments: "20K", shares: "95K" },
];

export const FALLBACK_LIVE_STREAMS: LiveStream[] = [
  { id: "l1", title: "Championship Finals - Game 5 [EN]", streamer: "ESports Central", platformId: "twitch", viewers: "1.2M", category: "Esports", isLive: true, startedAgo: "3h 24m" },
  { id: "l2", title: "24/7 Lofi Hip Hop Radio - Beats to Relax/Study", streamer: "ChillBeats", platformId: "youtube", viewers: "48K", category: "Music", isLive: true, startedAgo: "12d" },
  { id: "l3", title: "Late Night Coding Session - Building a Game Engine", streamer: "DevStream", platformId: "kick", viewers: "15K", category: "Software Dev", isLive: true, startedAgo: "5h 12m" },
  { id: "l4", title: "Pro League Season 8 - Semifinals", streamer: "Gaming Central", platformId: "afreecatv", viewers: "890K", category: "Gaming", isLive: true, startedAgo: "2h 45m" },
  { id: "l5", title: "Cooking Live: Authentic Ramen from Scratch", streamer: "Chef Takeshi", platformId: "bilibili", viewers: "234K", category: "Cooking", isLive: true, startedAgo: "1h 30m" },
  { id: "l6", title: "Concert Live: Indie Band Tour 2026", streamer: "MusicLive", platformId: "facebook-watch", viewers: "67K", category: "Music", isLive: true, startedAgo: "45m" },
  { id: "l7", title: "Tech News Roundup - Live Discussion", streamer: "TechTalk", platformId: "x-video", viewers: "125K", category: "Technology", isLive: true, startedAgo: "1h 15m" },
  { id: "l8", title: "Anime Watch Party - New Season Premiere", streamer: "AnimeFans", platformId: "niconico", viewers: "445K", category: "Anime", isLive: true, startedAgo: "2h 10m" },
  { id: "l9", title: "Boxing Championship Undercard Fights", streamer: "FightZone", platformId: "rumble", viewers: "320K", category: "Sports", isLive: true, startedAgo: "4h 30m" },
  { id: "l10", title: "K-Pop Fan Meeting Special", streamer: "KpopLive", platformId: "vlive", viewers: "1.8M", category: "K-Pop", isLive: true, startedAgo: "30m" },
  { id: "l11", title: "Mobile Gaming Tournament Finals", streamer: "MobileESports", platformId: "nimo-tv", viewers: "78K", category: "Gaming", isLive: true, startedAgo: "1h 45m" },
  { id: "l12", title: "Game Dev Marathon - 48 Hour Challenge", streamer: "IndieDevs", platformId: "trovo", viewers: "12K", category: "Software Dev", isLive: true, startedAgo: "18h" },
];
