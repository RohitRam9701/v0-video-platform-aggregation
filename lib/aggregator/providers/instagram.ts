import type { CountryConfig } from "@/lib/countries";
import { buildUrl, ProviderError, requestJson, type QueryParams } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor } from "../utils";
import type { Provider } from "./base";

/**
 * Instagram provider.
 *
 * Instagram exposes no public API for third-party trending/explore discovery.
 * Its internal explore endpoints (/explore/grid) are login-gated and require
 * request signing, so they cannot be called keyless from a server. The best
 * keyless approach is the internal web_profile_info REST endpoint, which returns
 * a profile's recent media — including reels — with the x-ig-app-id header and
 * no login. It is unofficial, fragile, and may change without notice; the
 * provider is keyless and fails gracefully.
 *
 * For the trending feed we combine reels from a curated set of popular, widely
 * followed accounts. For search, the query is treated as a username.
 *
 * Sources consulted:
 * - web-data-labs.com (2026): web_profile_info + x-ig-app-id keyless access
 * - scrapfly.io (2026-12): Instagram scraping 2026 internal endpoints
 */

const PROFILE_URL = "https://i.instagram.com/api/v1/users/web_profile_info";

const IG_APP_ID = "936619743392459";

const PUBLIC_USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1";

const HEADERS: Record<string, string> = {
  "x-ig-app-id": IG_APP_ID,
  "User-Agent": PUBLIC_USER_AGENT,
};

/** Popular accounts whose public reels form the trending feed. */
const POPULAR_ACCOUNTS = [
  "instagram",
  "scout220",
  "natgeo",
  "nasa",
  "nba",
];

interface InstagramEdgeNode {
  id?: string;
  shortcode?: string;
  is_video?: boolean;
  product_type?: string; // "clips" = reel
  edge_media_to_caption?: { edges?: { node?: { text?: string } }[] };
  edge_media_preview_like?: { count?: number };
  edge_media_to_comment?: { count?: number };
  thumbnail_resources?: { src?: string; width?: number; height?: number }[];
  media_url?: string;
  taken_at_timestamp?: number;
  dimensions?: { height?: number; width?: number };
  video_duration?: number;
}

interface InstagramProfileResponse {
  data?: {
    username?: string;
    full_name?: string;
    edge_owner_to_timeline_media?: {
      edges?: { node: InstagramEdgeNode }[];
      page_info?: { has_next_page?: boolean };
    };
  };
}

/** Builds Instagram's official embed iframe URL for a reel. */
export function instagramEmbedUrl(mediaId: string): string {
  return `https://www.instagram.com/reel/${mediaId}/embed`;
}

function toMediaItem(node: InstagramEdgeNode, username: string): MediaItem | null {
  // Keep only reels (product_type "clips") and video posts.
  if (!node.is_video) return null;
  if (node.product_type && node.product_type !== "clips") return null;
  const id = node.id ?? node.shortcode;
  if (!id) return null;
  const caption = node.edge_media_to_caption?.edges?.[0]?.node?.text ?? "";
  const thumbnail =
    node.thumbnail_resources?.slice()
      .sort((a, b) => (b.height ?? 0) - (a.height ?? 0))[0]?.src ??
    node.media_url;
  const durationSeconds = node.video_duration;
  return {
    id: `instagram:${id}`,
    platformId: "instagram-reels",
    title: caption.split("\n")[0]?.slice(0, 140) || `Reel by @${username}`,
    creator: `@${username}`,
    url: `https://www.instagram.com/reel/${node.shortcode ?? id}`,
    // Instagram's official embed iframe for a reel — plays in-app.
    embedUrl: instagramEmbedUrl(node.shortcode ?? id),
    thumbnail,
    description: caption,
    durationSeconds,
    views: undefined,
    likes: node.edge_media_preview_like?.count,
    publishedAt: node.taken_at_timestamp
      ? new Date(node.taken_at_timestamp * 1000).toISOString()
      : undefined,
    isLive: false,
    kind: kindFor(durationSeconds),
  };
}

async function profileReels(username: string): Promise<MediaItem[]> {
  const params: QueryParams = { username };
  const data = await requestJson<InstagramProfileResponse>(
    buildUrl(PROFILE_URL, params),
    { headers: HEADERS, revalidate: 900 },
  );
  const media = data.data?.edge_owner_to_timeline_media;
  const edges = media?.edges ?? [];
  return edges.flatMap((edge) => {
    const item = toMediaItem(edge.node, data.data?.username ?? username);
    return item ? [item] : [];
  });
}

async function trending(country: CountryConfig): Promise<MediaItem[]> {
  // Combine reels from several popular accounts; de-duplicate by id.
  const settled = await Promise.allSettled(
    POPULAR_ACCOUNTS.map((u) => profileReels(u)),
  );
  const items = settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

async function feed(filter: FeedFilter, country: CountryConfig): Promise<MediaItem[]> {
  const items = await trending(country);
  if (filter === "shorts" || filter === "trending") return items;
  return items;
}

async function search(query: string, country: CountryConfig): Promise<MediaItem[]> {
  // Instagram's keyword-search and explore endpoints are login-gated and
  // cannot be called keyless from a server. We combine two best-effort
  // approaches: (1) filter the popular accounts' reels by caption keyword,
  // and (2) treat the query as a username and return that account's reels.
  // Results from both are merged and de-duplicated.
  const needle = query.toLowerCase();

  // Approach 1: keyword match across the trending reels' captions/titles.
  const trendingItems = await trending(country);
  const keywordMatched = trendingItems.filter((item) => {
    const haystack = `${item.title} ${item.creator} ${item.description ?? ""}`.toLowerCase();
    return haystack.includes(needle);
  });

  // Approach 2: treat the query as a username.
  const username = query.replace(/^@/, "").toLowerCase();
  let usernameReels: MediaItem[] = [];
  if (username) {
    try {
      usernameReels = await profileReels(username);
    } catch (err) {
      if (!(err instanceof ProviderError)) throw err;
    }
  }

  const seen = new Set<string>();
  return [...keywordMatched, ...usernameReels].filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export const instagramProvider: Provider = {
  id: "instagram-reels",
  name: "Instagram Reels",
  requiredEnv: [],
  feeds: ["trending", "shorts"],
  countries: "all",
  fetchFeed: feed,
  fetchSearch: search,
};
