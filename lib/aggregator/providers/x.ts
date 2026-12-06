import type { CountryConfig } from "@/lib/countries";
import { buildUrl, requestJson } from "../http";
import type { MediaItem } from "../types";
import { firstLine, kindFor } from "../utils";
import { requireEnv, type Provider } from "./base";

const API_URL = "https://api.x.com/2/tweets/search/recent";

interface XTweet {
  id: string;
  text: string;
  author_id?: string;
  created_at?: string;
  public_metrics?: { like_count?: number; impression_count?: number };
  attachments?: { media_keys?: string[] };
}

interface XMedia {
  media_key: string;
  type: string;
  preview_image_url?: string;
  duration_ms?: number;
}

interface XUser {
  id: string;
  username: string;
}

interface XSearchResponse {
  data?: XTweet[];
  includes?: { media?: XMedia[]; users?: XUser[] };
}

function languageClause(country: CountryConfig): string {
  if (country.languages.length === 0) return "";
  return `(${country.languages.map((language) => `lang:${language}`).join(" OR ")})`;
}

async function searchVideos(query: string, country: CountryConfig): Promise<MediaItem[]> {
  const token = requireEnv("X_BEARER_TOKEN");
  const fullQuery = [query, languageClause(country), "has:videos", "-is:retweet"]
    .filter(Boolean)
    .join(" ");
  const data = await requestJson<XSearchResponse>(
    buildUrl(API_URL, {
      query: fullQuery,
      max_results: "50",
      "tweet.fields": "created_at,public_metrics,author_id",
      expansions: "attachments.media_keys,author_id",
      "media.fields": "type,preview_image_url,duration_ms",
      "user.fields": "username,name",
    }),
    { headers: { Authorization: `Bearer ${token}` }, revalidate: 600 },
  );

  const mediaByKey = new Map((data.includes?.media ?? []).map((media) => [media.media_key, media] as const));
  const usersById = new Map((data.includes?.users ?? []).map((user) => [user.id, user] as const));

  return (data.data ?? []).flatMap((tweet): MediaItem[] => {
    const video = tweet.attachments?.media_keys
      ?.map((key) => mediaByKey.get(key))
      .find((media) => media?.type === "video");
    if (!video) return [];
    const user = tweet.author_id ? usersById.get(tweet.author_id) : undefined;
    const durationSeconds = video.duration_ms ? Math.round(video.duration_ms / 1000) : undefined;
    return [
      {
        id: `x-video:${tweet.id}`,
        platformId: "x-video",
        title: firstLine(tweet.text) || "Video post on X",
        creator: user ? `@${user.username}` : "X user",
        url: user ? `https://x.com/${user.username}/status/${tweet.id}` : `https://x.com/i/status/${tweet.id}`,
        thumbnail: video.preview_image_url,
        durationSeconds,
        likes: tweet.public_metrics?.like_count,
        views: tweet.public_metrics?.impression_count,
        publishedAt: tweet.created_at,
        isLive: false,
        kind: kindFor(durationSeconds),
      },
    ];
  });
}

export const xProvider: Provider = {
  id: "x-video",
  name: "X",
  requiredEnv: ["X_BEARER_TOKEN"],
  feeds: ["latest"],
  countries: "all",
  fetchFeed: (_filter, country) => searchVideos("", country),
  fetchSearch: (query, country) => searchVideos(query, country),
};
