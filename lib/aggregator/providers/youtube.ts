import type { CountryConfig } from "@/lib/countries";
import { buildUrl, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor, parseIsoDuration, toCount } from "../utils";
import { requireEnv, type Provider } from "./base";

const API_BASE = "https://www.googleapis.com/youtube/v3";
const VIDEO_PARTS = "snippet,statistics,contentDetails,liveStreamingDetails";

interface YouTubeThumbnail {
  url?: string;
}

interface YouTubeVideo {
  id: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    description?: string;
    tags?: string[];
    publishedAt?: string;
    liveBroadcastContent?: string;
    thumbnails?: { default?: YouTubeThumbnail; medium?: YouTubeThumbnail; high?: YouTubeThumbnail };
  };
  statistics?: { viewCount?: string; likeCount?: string };
  contentDetails?: { duration?: string };
  liveStreamingDetails?: { concurrentViewers?: string };
}

interface YouTubeListResponse<T> {
  items?: T[];
  nextPageToken?: string;
}

interface YouTubeSearchHit {
  id?: { videoId?: string };
}

function regionFor(country: CountryConfig): string | undefined {
  return country.code === "WORLD" ? undefined : country.code;
}

function toMediaItem(video: YouTubeVideo): MediaItem {
  const durationSeconds = parseIsoDuration(video.contentDetails?.duration);
  const isLive = video.snippet?.liveBroadcastContent === "live";
  const thumbnails = video.snippet?.thumbnails;
  return {
    id: `youtube:${video.id}`,
    platformId: "youtube",
    title: video.snippet?.title ?? "Untitled video",
    creator: video.snippet?.channelTitle ?? "YouTube",
    url: `https://www.youtube.com/watch?v=${video.id}`,
    thumbnail: (thumbnails?.high ?? thumbnails?.medium ?? thumbnails?.default)?.url,
    embedUrl: `https://www.youtube.com/embed/${video.id}`,
    description: video.snippet?.description,
    tags: video.snippet?.tags?.length ? video.snippet.tags : undefined,
    durationSeconds,
    views: toCount(video.statistics?.viewCount),
    likes: toCount(video.statistics?.likeCount),
    viewers: isLive ? toCount(video.liveStreamingDetails?.concurrentViewers) : undefined,
    publishedAt: video.snippet?.publishedAt,
    isLive,
    kind: isLive ? "live" : kindFor(durationSeconds),
  };
}

/** Chart-based trending list. Costs 1 quota unit per page, so it is the cheapest feed. */
async function mostPopular(country: CountryConfig, apiKey: string, pages: number): Promise<MediaItem[]> {
  const items: MediaItem[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < pages; page++) {
    const data = await requestJson<YouTubeListResponse<YouTubeVideo>>(
      buildUrl(`${API_BASE}/videos`, {
        part: VIDEO_PARTS,
        chart: "mostPopular",
        regionCode: regionFor(country),
        maxResults: "50",
        pageToken,
        key: apiKey,
      }),
      { revalidate: 900 },
    );
    items.push(...(data.items ?? []).map(toMediaItem));
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return items;
}

/** Search costs 100 quota units per call, so results are cached for longer. */
async function searchIds(
  country: CountryConfig,
  apiKey: string,
  params: Record<string, string>,
): Promise<string[]> {
  const data = await requestJson<YouTubeListResponse<YouTubeSearchHit>>(
    buildUrl(`${API_BASE}/search`, {
      part: "snippet",
      type: "video",
      maxResults: "50",
      regionCode: regionFor(country),
      key: apiKey,
      ...params,
    }),
    { revalidate: 600 },
  );
  return (data.items ?? []).flatMap((hit) => (hit.id?.videoId ? [hit.id.videoId] : []));
}

async function hydrate(ids: string[], apiKey: string): Promise<MediaItem[]> {
  const uniqueIds = [...new Set(ids)].slice(0, 50);
  if (uniqueIds.length === 0) return [];
  const data = await requestJson<YouTubeListResponse<YouTubeVideo>>(
    buildUrl(`${API_BASE}/videos`, { part: VIDEO_PARTS, id: uniqueIds.join(","), key: apiKey }),
    { revalidate: 300 },
  );
  return (data.items ?? []).map(toMediaItem);
}

async function feed(filter: FeedFilter, country: CountryConfig): Promise<MediaItem[]> {
  const apiKey = requireEnv("YOUTUBE_API_KEY");
  if (filter === "trending") return mostPopular(country, apiKey, 1);
  if (filter === "shorts") {
    const popular = await mostPopular(country, apiKey, 3);
    return popular.filter((item) => item.kind === "short");
  }
  if (filter === "latest") return hydrate(await searchIds(country, apiKey, { order: "date" }), apiKey);
  if (filter === "popular") return hydrate(await searchIds(country, apiKey, { order: "viewCount" }), apiKey);
  return hydrate(await searchIds(country, apiKey, { eventType: "live", order: "viewCount" }), apiKey);
}

async function search(query: string, country: CountryConfig): Promise<MediaItem[]> {
  const apiKey = requireEnv("YOUTUBE_API_KEY");
  return hydrate(await searchIds(country, apiKey, { q: query, order: "relevance" }), apiKey);
}

export const youtubeProvider: Provider = {
  id: "youtube",
  name: "YouTube",
  requiredEnv: ["YOUTUBE_API_KEY"],
  feeds: ["trending", "latest", "popular", "shorts", "live"],
  countries: "all",
  countryAware: true,
  fetchFeed: feed,
  fetchSearch: search,
};
