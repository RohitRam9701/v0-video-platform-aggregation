import type { CountryConfig } from "@/lib/countries";
import { buildUrl, ProviderError, requestJson, type QueryParams } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { isoFromUnix, kindFor } from "../utils";
import { cachedToken, requireEnv, type Provider } from "./base";
import { hasEnv } from "../env-override";

const TOKEN_URL = "https://www.reddit.com/api/v1/access_token";
const OAUTH_BASE = "https://oauth.reddit.com";
const PUBLIC_BASE = "https://www.reddit.com";

/**
 * Reddit blocks generic/datacenter User-Agents on its public JSON endpoints,
 * so the no-key path sends a browser-like UA. The OAuth path keeps its own
 * header and uses the oauth.reddit.com host for higher rate limits.
 */
const PUBLIC_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

interface RedditPost {
  id: string;
  title: string;
  subreddit_name_prefixed?: string;
  permalink: string;
  is_video?: boolean;
  over_18?: boolean;
  score?: number;
  created_utc?: number;
  thumbnail?: string;
  preview?: { images?: { source?: { url?: string } }[] };
  media?: { reddit_video?: { duration?: number; width?: number; height?: number } };
}

interface RedditListing {
  data?: { children?: { data: RedditPost }[] };
}

/** True when OAuth credentials are configured for this request/profile. */
function hasOAuth(): boolean {
  return hasEnv("REDDIT_CLIENT_ID") && hasEnv("REDDIT_CLIENT_SECRET");
}

async function appToken(): Promise<string> {
  return cachedToken("reddit", async () => {
    const credentials = Buffer.from(
      `${requireEnv("REDDIT_CLIENT_ID")}:${requireEnv("REDDIT_CLIENT_SECRET")}`,
    ).toString("base64");
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new ProviderError(`Reddit authentication failed (HTTP ${response.status})`);
    const json = (await response.json()) as { access_token: string; expires_in: number };
    return { token: json.access_token, expiresInSeconds: json.expires_in };
  });
}

/**
 * Reddit does not allow third-party sites to embed its hosted videos via an
 * iframe. The official `reddit.com/media/embed/` endpoint is restricted, has
 * been repeatedly broken for Reddit-hosted video posts (returning the
 * Reddit homepage instead of the player), and Reddit's Embeds terms restrict
 * third-party display. So Reddit videos are NOT embeddable inline — they open
 * in the in-app browser on reddit.com, which plays them reliably.
 */
export const REDDIT_EMBED_NOTE =
  "Reddit doesn't allow its videos to be embedded on other websites — this video opens in the in-app browser on reddit.com.";

/** Kept for reference; not used as an embed because Reddit blocks it. */
export function redditEmbedUrl(permalink: string): string {
  return `https://www.reddit.com/media/embed/?url=${encodeURIComponent(`https://www.reddit.com${permalink}`)}`;
}

function toMediaItem(post: RedditPost): MediaItem | null {
  const video = post.media?.reddit_video;
  if (!post.is_video || !video || post.over_18) return null;
  const durationSeconds = video.duration;
  const isVertical = (video.height ?? 0) > (video.width ?? 0);
  const preview = post.preview?.images?.[0]?.source?.url?.replaceAll("&amp;", "&");
  const thumbnail = preview ?? (post.thumbnail?.startsWith("http") ? post.thumbnail : undefined);
  const creator = post.subreddit_name_prefixed ?? "Reddit";
  return {
    id: `reddit:${post.id}`,
    platformId: "reddit-video",
    title: post.title,
    creator,
    url: `https://www.reddit.com${post.permalink}`,
    thumbnail,
    description: post.title,
    note: REDDIT_EMBED_NOTE,
    tags: post.subreddit_name_prefixed
      ? post.subreddit_name_prefixed.replace(/^r\//, "").split(/[_\s-]+/).filter(Boolean)
      : undefined,
    durationSeconds,
    likes: post.score,
    publishedAt: isoFromUnix(post.created_utc),
    isLive: false,
    kind: isVertical && kindFor(durationSeconds) === "short" ? "short" : "long",
  };
}

async function listing(path: string, params: QueryParams): Promise<MediaItem[]> {
  const paramsWithLimit = { limit: "100", raw_json: "1", ...params };

  if (hasOAuth()) {
    const token = await appToken();
    const data = await requestJson<RedditListing>(
      buildUrl(`${OAUTH_BASE}${path}`, paramsWithLimit),
      { headers: { Authorization: `bearer ${token}` }, revalidate: 600 },
    );
    return (data.data?.children ?? []).flatMap((child) => {
      const item = toMediaItem(child.data);
      return item ? [item] : [];
    });
  }

  // No-key fallback: Reddit's public JSON for public subreddits / search.
  const data = await requestJson<RedditListing>(buildUrl(`${PUBLIC_BASE}${path}`, paramsWithLimit), {
    headers: { "User-Agent": PUBLIC_USER_AGENT },
    revalidate: 600,
  });
  return (data.data?.children ?? []).flatMap((child) => {
    const item = toMediaItem(child.data);
    return item ? [item] : [];
  });
}

function sortFor(filter: FeedFilter): string | undefined {
  switch (filter) {
    case "trending":
    case "shorts":
      return "hot";
    case "latest":
      return "new";
    case "popular":
      return "top";
    default:
      return undefined;
  }
}

async function feed(filter: FeedFilter, country: CountryConfig): Promise<MediaItem[]> {
  const sort = sortFor(filter);
  if (!sort) return [];
  const subreddits = country.redditSubs.join("+");
  const items = await listing(`/r/${subreddits}/${sort}`, filter === "popular" ? { t: "week" } : {});
  return filter === "shorts" ? items.filter((item) => item.kind === "short") : items;
}

export const redditProvider: Provider = {
  id: "reddit-video",
  name: "Reddit",
  requiredEnv: [],
  feeds: ["trending", "latest", "popular", "shorts"],
  countries: "all",
  fetchFeed: feed,
  fetchSearch: (query) => listing("/search", { q: query, type: "link", sort: "relevance" }),
};
