import type { CountryConfig } from "@/lib/countries";
import { buildUrl, ProviderError, requestJson, USER_AGENT, type QueryParams } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { isoFromUnix, kindFor } from "../utils";
import { cachedToken, requireEnv, type Provider } from "./base";

const TOKEN_URL = "https://www.reddit.com/api/v1/access_token";
const API_BASE = "https://oauth.reddit.com";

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
        "User-Agent": USER_AGENT,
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

function toMediaItem(post: RedditPost): MediaItem | null {
  const video = post.media?.reddit_video;
  if (!post.is_video || !video || post.over_18) return null;
  const durationSeconds = video.duration;
  const isVertical = (video.height ?? 0) > (video.width ?? 0);
  const preview = post.preview?.images?.[0]?.source?.url?.replaceAll("&amp;", "&");
  const thumbnail = preview ?? (post.thumbnail?.startsWith("http") ? post.thumbnail : undefined);
  return {
    id: `reddit:${post.id}`,
    platformId: "reddit-video",
    title: post.title,
    creator: post.subreddit_name_prefixed ?? "Reddit",
    url: `https://www.reddit.com${post.permalink}`,
    thumbnail,
    durationSeconds,
    likes: post.score,
    publishedAt: isoFromUnix(post.created_utc),
    isLive: false,
    kind: isVertical && kindFor(durationSeconds) === "short" ? "short" : "long",
  };
}

async function listing(path: string, params: QueryParams): Promise<MediaItem[]> {
  const token = await appToken();
  const data = await requestJson<RedditListing>(
    buildUrl(`${API_BASE}${path}`, { limit: "100", raw_json: "1", ...params }),
    { headers: { Authorization: `bearer ${token}` }, revalidate: 600 },
  );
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
  requiredEnv: ["REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET"],
  feeds: ["trending", "latest", "popular", "shorts"],
  countries: "all",
  fetchFeed: feed,
  fetchSearch: (query) => listing("/search", { q: query, type: "link", sort: "relevance" }),
};
