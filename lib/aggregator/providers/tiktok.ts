import type { CountryConfig } from "@/lib/countries";
import { buildUrl, ProviderError, requestJson, type QueryParams } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor } from "../utils";
import type { Provider } from "./base";

/**
 * TikTok provider.
 *
 * TikTok has no official public API for third-party video discovery, and its
 * web "discover/item-list" endpoint requires cryptographic request signing
 * (X-Bogus / X-Argus) plus datacenter-IP blocking, so it cannot be called
 * keyless from a server. Instead this provider reads TikTok's Creative Center
 * "Top Contents" endpoint, which is the public trending data TikTok shows to
 * logged-out visitors. It is unofficial and may change without notice; it is
 * keyless and fails gracefully — when the endpoint is unavailable the
 * aggregator reports TikTok as a source gap instead of breaking the feed.
 *
 * The endpoint is unsigned: it needs only browser-like headers (Origin,
 * Referer, agw-js-conv). Logged out it returns trending videos for the US
 * region; we combine multiple sort orders to widen the result set.
 *
 * Sources consulted:
 * - dev.to/meng_xipeng (2026-10-27): Creative Center redesign + unsigned endpoint
 * - adextract.co (2026-11-02): Creative Center API internals
 */

const OVERVIEW_URL = "https://ads.us.tiktok.com/CreativeOne/Report/GetTopContentsOverview";
const TOP_CONTENTS_URL = "https://ads.us.tiktok.com/CreativeOne/Report/CreativeCenterGetTopContentsList";

const CREATIVE_HEADERS: Record<string, string> = {
  Origin: "https://ads.tiktok.com",
  Referer: "https://ads.tiktok.com/",
  "agw-js-conv": "str",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
};

interface TikTokCreator {
  handlerName?: string;
  nickname?: string;
}

interface TikTokItemInfo {
  itemID?: string;
  itemTitle?: string;
  itemDesc?: string;
  coverImage?: string;
  videoDuration?: number;
}

interface TikTokMetrics {
  videoViews?: number;
  likeCount?: number;
  commentCount?: number;
  shareCount?: number;
  createdAt?: number;
}

interface TikTokCreativeEntity {
  itemInfo?: TikTokItemInfo;
  itemAuthorInfo?: TikTokCreator;
  itemMetrics?: TikTokMetrics;
}

interface TikTokTopContentsResponse {
  entityInfos?: TikTokCreativeEntity[];
  pagination?: { hasMore?: boolean; totalCount?: number };
}

interface TikTokOverviewResponse {
  lastWeeklyEndTimestamp?: number;
}

/** Builds TikTok's official Embed Player iframe URL from a video id. */
export function tiktokEmbedUrl(videoId: string): string {
  return `https://www.tiktok.com/player/v1/${videoId}`;
}

function toMediaItem(entity: TikTokCreativeEntity): MediaItem | null {
  const info = entity.itemInfo;
  const id = info?.itemID;
  if (!id) return null;
  const author = entity.itemAuthorInfo;
  const handle = author?.handlerName ?? "tiktok";
  const creator = handle.startsWith("@") ? handle : `@${handle}`;
  const metrics = entity.itemMetrics;
  const durationSeconds = info?.videoDuration;
  return {
    id: `tiktok:${id}`,
    platformId: "tiktok",
    title: info?.itemTitle || info?.itemDesc || "TikTok video",
    creator,
    url: `https://www.tiktok.com/@${handle}/video/${id}`,
    // TikTok's official Embed Player iframe — plays the video in-app.
    embedUrl: tiktokEmbedUrl(id),
    thumbnail: info?.coverImage,
    description: info?.itemDesc,
    durationSeconds,
    views: metrics?.videoViews,
    likes: metrics?.likeCount,
    publishedAt: metrics?.createdAt
      ? new Date(metrics.createdAt * 1000).toISOString()
      : undefined,
    isLive: false,
    kind: kindFor(durationSeconds),
  };
}

/** Fetches the current weekly end timestamp used to scope trending results. */
async function weeklyEndTimestamp(): Promise<number> {
  const data = await requestJson<TikTokOverviewResponse>(OVERVIEW_URL, {
    headers: CREATIVE_HEADERS,
    revalidate: 3600,
  });
  const ts = data.lastWeeklyEndTimestamp;
  if (!ts || ts <= 0) {
    throw new ProviderError("TikTok Creative Center overview returned no weekly timestamp");
  }
  return ts;
}

/**
 * Fetches trending videos for one sort-order. We combine multiple sort
 * orders (by views and by engagement) to get a larger, more diverse set —
 * logged out the endpoint caps results per call and ignores pagination.
 */
async function trendingSort(
  orderByMetric: number,
  weekEnd: number,
): Promise<MediaItem[]> {
  const params: QueryParams = {
    countryCode: "US",
    contentLabelIDs: "", // "" = all content categories
    orderByMetric: String(orderByMetric),
    organicOnly: "false",
    periodDimension: "3", // 3 = weekly
    periodEndTimestamp: String(weekEnd),
    page: "1",
    limit: "20",
  };
  const data = await requestJson<TikTokTopContentsResponse>(
    buildUrl(TOP_CONTENTS_URL, params),
    { headers: CREATIVE_HEADERS, revalidate: 1800 },
  );
  return (data.entityInfos ?? []).flatMap((entity) => {
    const item = toMediaItem(entity);
    return item ? [item] : [];
  });
}

async function trending(country: CountryConfig): Promise<MediaItem[]> {
  const weekEnd = await weeklyEndTimestamp();
  // Combine sort orders and de-duplicate by id to widen the trending set.
  const [byViews, byEngagement] = await Promise.allSettled([
    trendingSort(1, weekEnd), // 1 = views
    trendingSort(2, weekEnd), // 2 = engagement rate
  ]);
  const items = [
    ...(byViews.status === "fulfilled" ? byViews.value : []),
    ...(byEngagement.status === "fulfilled" ? byEngagement.value : []),
  ];
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

async function feed(filter: FeedFilter, country: CountryConfig): Promise<MediaItem[]> {
  const items = await trending(country);
  if (filter === "shorts") return items.filter((item) => item.kind === "short");
  return items;
}

async function search(query: string, country: CountryConfig): Promise<MediaItem[]> {
  // TikTok's Creative Center trending endpoint is keyword-less; keyword search
  // filters the trending set by title/creator. This keeps search functional
  // without keys or request signing.
  const items = await trending(country);
  const needle = query.toLowerCase();
  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(needle) ||
      item.creator.toLowerCase().includes(needle),
  );
}

export const tiktokProvider: Provider = {
  id: "tiktok",
  name: "TikTok",
  requiredEnv: [],
  feeds: ["trending", "shorts"],
  countries: "all",
  fetchFeed: feed,
  fetchSearch: search,
};
