import { getJSON } from "./http";
import { formatCount, formatDuration, parseIsoDuration, timeAgo, toUnix } from "./format";
import type { FeedKind, Provider, ProviderContext, Video } from "./types";

/**
 * YouTube Data API v3 (official). Requires YOUTUBE_API_KEY.
 * Quota: videos.list = 1 unit, search.list = 100 units (10,000 units/day by default),
 * so search-based kinds are cached longer.
 */

const BASE = "https://www.googleapis.com/youtube/v3";
const PARTS = "snippet,contentDetails,statistics,status,liveStreamingDetails";

interface YtVideo {
  id: string;
  snippet: {
    title: string;
    channelTitle: string;
    publishedAt: string;
    thumbnails?: Record<string, { url: string }>;
    liveBroadcastContent?: string;
  };
  contentDetails?: { duration?: string };
  statistics?: { viewCount?: string; likeCount?: string };
  status?: { embeddable?: boolean };
  liveStreamingDetails?: { concurrentViewers?: string };
}

interface YtList<T> {
  items?: T[];
}

interface YtSearchItem {
  id: { videoId?: string };
}

const key = () => process.env.YOUTUBE_API_KEY ?? "";

function toVideo(v: YtVideo, kind?: FeedKind): Video {
  const seconds = parseIsoDuration(v.contentDetails?.duration);
  const live = v.snippet.liveBroadcastContent === "live";
  const thumbs = v.snippet.thumbnails ?? {};
  const isShort = kind === "shorts";
  const viewCount = Number(live ? v.liveStreamingDetails?.concurrentViewers : v.statistics?.viewCount) || 0;
  return {
    id: v.id,
    title: v.snippet.title,
    channel: v.snippet.channelTitle,
    platformId: isShort ? "youtube-shorts" : "youtube",
    views: formatCount(viewCount),
    duration: live ? "LIVE" : formatDuration(seconds),
    likes: formatCount(v.statistics?.likeCount),
    timeAgo: live ? "Live" : timeAgo(toUnix(v.snippet.publishedAt)),
    thumbnail: (thumbs.high ?? thumbs.medium ?? thumbs.default)?.url,
    videoUrl: isShort ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`,
    embedUrl: v.status?.embeddable === false ? undefined : `https://www.youtube.com/embed/${v.id}`,
    viewCount,
    publishedAt: toUnix(v.snippet.publishedAt),
    isLive: live,
    vertical: isShort,
  };
}

async function hydrate(ids: string[], kind: FeedKind | undefined, ctx: ProviderContext, revalidate: number): Promise<Video[]> {
  if (ids.length === 0) return [];
  const url = `${BASE}/videos?part=${PARTS}&id=${ids.join(",")}&maxResults=50&key=${key()}`;
  const data = await getJSON<YtList<YtVideo>>(url, { signal: ctx.signal, revalidate });
  return (data.items ?? []).map((v) => toVideo(v, kind));
}

async function searchIds(params: Record<string, string>, ctx: ProviderContext, revalidate: number): Promise<string[]> {
  const qs = new URLSearchParams({
    part: "snippet",
    type: "video",
    maxResults: "25",
    regionCode: ctx.region.code,
    relevanceLanguage: ctx.region.langs[0],
    safeSearch: "moderate",
    key: key(),
    ...params,
  });
  const data = await getJSON<YtList<YtSearchItem>>(`${BASE}/search?${qs}`, { signal: ctx.signal, revalidate });
  return (data.items ?? []).map((i) => i.id.videoId).filter((x): x is string => Boolean(x));
}

export const youtube: Provider = {
  id: "youtube",
  name: "YouTube",
  env: ["YOUTUBE_API_KEY"],
  docs: "https://developers.google.com/youtube/v3/getting-started",
  kinds: ["trending", "popular", "latest", "shorts", "live"],
  canSearch: true,
  regional: true,

  async feed(kind, ctx) {
    switch (kind) {
      case "trending":
      case "popular": {
        const qs = new URLSearchParams({
          part: PARTS,
          chart: "mostPopular",
          regionCode: ctx.region.code,
          maxResults: "30",
          key: key(),
        });
        const data = await getJSON<YtList<YtVideo>>(`${BASE}/videos?${qs}`, { signal: ctx.signal, revalidate: 900 });
        const videos = (data.items ?? []).map((v) => toVideo(v));
        return kind === "popular" ? videos.sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0)) : videos;
      }
      case "latest": {
        const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
        const ids = await searchIds({ order: "date", publishedAfter: since, videoDuration: "medium" }, ctx, 900);
        return hydrate(ids, kind, ctx, 900);
      }
      case "shorts": {
        const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
        const ids = await searchIds(
          { q: "#shorts", order: "viewCount", videoDuration: "short", publishedAfter: since },
          ctx,
          3600,
        );
        const videos = await hydrate(ids, kind, ctx, 3600);
        return videos.filter((v) => v.embedUrl && v.duration !== "" && toSeconds(v.duration) <= 180);
      }
      case "live": {
        const ids = await searchIds({ eventType: "live", order: "viewCount" }, ctx, 1800);
        return hydrate(ids, kind, ctx, 300);
      }
    }
  },

  async search(query, ctx) {
    const ids = await searchIds({ q: query, maxResults: "20" }, ctx, 300);
    return hydrate(ids, undefined, ctx, 300);
  },
};

function toSeconds(d: string): number {
  const parts = d.split(":").map(Number);
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}
