import type { CountryConfig } from "@/lib/countries";
import { buildUrl, requestJson, type QueryParams } from "../http";
import { getEnv } from "../env-override";
import type { FeedFilter, MediaItem } from "../types";
import { isoFromUnix, kindFor, toCount } from "../utils";
import type { Provider } from "./base";

const API_URL = "https://api.dailymotion.com/videos";
const FIELDS = "id,title,description,owner.screenname,thumbnail_480_url,duration,views_total,likes_total,created_time";

/**
 * Dailymotion now requires a Player ID in every embed URL (enforced since
 * Feb 2026). The legacy embed endpoint
 * (https://www.dailymotion.com/embed/video/{id} → geo.dailymotion.com/player.html?video={id})
 * returns HTTP 403 "Forbidden" without one. When a Player ID is configured
 * (DAILYMOTION_PLAYER_ID), we build the working embed URL; without it we leave
 * embedUrl unset so the player falls back to opening the video on Dailymotion's
 * site instead of showing a broken 403.
 */
const PLAYER_EMBED = (playerId: string, id: string) =>
  `https://geo.dailymotion.com/player/${playerId}.html?video=${id}`;

/** Builds the working Dailymotion embed URL for a video id, or undefined when
 *  no Player ID is configured (so the player opens the video on Dailymotion's
 *  site instead of showing a 403 Forbidden embed). */
export function dailymotionEmbedUrl(
  videoId: string,
  playerId?: string | null,
): string | undefined {
  return playerId ? PLAYER_EMBED(playerId, videoId) : undefined;
}

interface DailymotionVideo {
  id: string;
  title?: string;
  description?: string;
  "owner.screenname"?: string;
  thumbnail_480_url?: string;
  duration?: number;
  views_total?: number;
  likes_total?: number;
  created_time?: number;
}

interface DailymotionListResponse {
  list?: DailymotionVideo[];
}

function sortFor(filter: FeedFilter): string | undefined {
  switch (filter) {
    case "trending":
      return "trending";
    case "latest":
      return "recent";
    case "popular":
      return "visited";
    default:
      return undefined;
  }
}

function countryParam(country: CountryConfig): string | undefined {
  return country.code === "WORLD" ? undefined : country.code;
}

function toMediaItem(video: DailymotionVideo): MediaItem {
  return {
    id: `dailymotion:${video.id}`,
    platformId: "dailymotion",
    title: video.title ?? "Untitled video",
    creator: video["owner.screenname"] ?? "Dailymotion",
    url: `https://www.dailymotion.com/video/${video.id}`,
    thumbnail: video.thumbnail_480_url,
    // Working embed when a Player ID is set; otherwise no embed so the player
    // opens the video on Dailymotion's site (avoids the 403 Forbidden).
    embedUrl: dailymotionEmbedUrl(video.id, getEnv("DAILYMOTION_PLAYER_ID")),
    description: video.description,
    durationSeconds: video.duration,
    views: toCount(video.views_total),
    likes: toCount(video.likes_total),
    publishedAt: isoFromUnix(video.created_time),
    isLive: false,
    kind: kindFor(video.duration),
  };
}

async function list(params: QueryParams): Promise<MediaItem[]> {
  const data = await requestJson<DailymotionListResponse>(
    buildUrl(API_URL, { fields: FIELDS, limit: "50", ...params }),
    { revalidate: 900 },
  );
  return (data.list ?? []).map(toMediaItem);
}

export const dailymotionProvider: Provider = {
  id: "dailymotion",
  name: "Dailymotion",
  requiredEnv: [],
  optionalEnv: ["DAILYMOTION_PLAYER_ID"],
  feeds: ["trending", "latest", "popular"],
  countries: "all",
  countryAware: true,
  fetchFeed: async (filter, country) => {
    const sort = sortFor(filter);
    return sort ? list({ sort, country: countryParam(country) }) : [];
  },
  fetchSearch: (query, country) =>
    list({ search: query, sort: "relevance", country: countryParam(country) }),
};
