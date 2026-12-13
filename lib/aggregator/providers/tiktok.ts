import type { CountryConfig } from "@/lib/countries";
import { buildUrl, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor } from "../utils";
import type { Provider } from "./base";

/**
 * TikTok provider.
 *
 * TikTok has no official public API for third-party video discovery, so this
 * provider uses TikTok's public web "trending/discover" endpoint (the same
 * endpoint the TikTok web app uses to populate the For You / trending feed).
 * It is unofficial and may change without notice; the provider is keyless and
 * fails gracefully — when the endpoint is unavailable the aggregator simply
 * reports TikTok as a source gap instead of breaking the feed.
 *
 * Sources consulted for a free, keyless approach:
 * - github.com/AntoinePaix/tokscrape (TikTok web API pagination)
 * - github.com/ThibaultJanBeyer/tiktok-scraper (TikTok web API scraping)
 */

const TRENDING_URL = "https://www.tiktok.com/api/discover/item-list";

interface TikTokItem {
  id?: string;
  item_title?: string;
  desc?: string;
  author?: {
    unique_id?: string;
    nickname?: string;
  };
  video?: {
     duration?: number;
    cover?: string;
    play_addr?: { url_list?: string[] };
  };
  stats?: {
    digg_count?: number;
    play_count?: number;
    comment_count?: number;
    share_count?: number;
  };
  create_time?: number;
}

interface TikTokDiscoverResponse {
  itemList?: TikTokItem[];
}

const PUBLIC_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/** Builds TikTok's official Embed Player iframe URL from a video id. */
export function tiktokEmbedUrl(videoId: string): string {
  return `https://www.tiktok.com/player/v1/${videoId}`;
}

function toMediaItem(item: TikTokItem): MediaItem | null {
  const id = item.id;
  if (!id) return null;
  const durationSeconds = item.video?.duration;
  const creator = item.author?.unique_id ?? item.author?.nickname ?? "TikTok";
  const thumbnail = item.video?.cover ?? item.video?.play_addr?.url_list?.[0];
  return {
    id: `tiktok:${id}`,
    platformId: "tiktok",
    title: item.item_title || item.desc || "TikTok video",
    creator: creator.startsWith("@") ? creator : `@${creator}`,
    url: `https://www.tiktok.com/@${creator.replace("@", "")}/video/${id}`,
    // TikTok's official Embed Player iframe — plays the video in-app.
    embedUrl: tiktokEmbedUrl(id),
    thumbnail,
    description: item.desc,
    durationSeconds,
    views: item.stats?.play_count,
    likes: item.stats?.digg_count,
    publishedAt: item.create_time
      ? new Date(item.create_time * 1000).toISOString()
      : undefined,
    isLive: false,
    kind: kindFor(durationSeconds),
  };
}

async function trending(country: CountryConfig): Promise<MediaItem[]> {
  const data = await requestJson<TikTokDiscoverResponse>(
    buildUrl(TRENDING_URL, {
      // Best-effort region hint; TikTok decides the actual region server-side.
      region: country.code === "WORLD" ? "US" : country.code,
      count: "50",
    }),
    {
      headers: { "User-Agent": PUBLIC_USER_AGENT },
      revalidate: 900,
    },
  );
  return (data.itemList ?? []).flatMap((item) => {
    const media = toMediaItem(item);
    return media ? [media] : [];
  });
}

async function feed(filter: FeedFilter, country: CountryConfig): Promise<MediaItem[]> {
  const items = await trending(country);
  if (filter === "shorts") return items.filter((item) => item.kind === "short");
  return items;
}

async function search(query: string, country: CountryConfig): Promise<MediaItem[]> {
  // TikTok's web search endpoint requires signed/obfuscated requests that are
  // not keyless, so keyword search falls back to the trending feed filtered by
  // the query in the title/creator. This keeps search functional without keys.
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
