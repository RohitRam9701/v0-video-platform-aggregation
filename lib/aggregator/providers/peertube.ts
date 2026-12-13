import type { CountryConfig } from "@/lib/countries";
import { buildUrl, ProviderError, requestJson, type QueryParams } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor } from "../utils";
import type { Provider } from "./base";

/** Several independent public instances; results are merged and de-duplicated by video UUID. */
const INSTANCES = ["framatube.org", "peertube.tv", "tube.tchncs.de", "video.blender.org"];

interface PeerTubeVideo {
  uuid: string;
  name: string;
  description?: string;
  tags?: string[];
  url: string;
  thumbnailPath?: string;
  embedPath?: string;
  duration?: number;
  views?: number;
  likes?: number;
  publishedAt?: string;
  isLive?: boolean;
  channel?: { displayName?: string };
}

interface PeerTubeListResponse {
  data?: PeerTubeVideo[];
}

function sortFor(filter: FeedFilter): string | undefined {
  switch (filter) {
    case "trending":
      return "-trending";
    case "latest":
      return "-publishedAt";
    case "popular":
      return "-views";
    default:
      return undefined;
  }
}

/** Build a valid thumbnail URL from a possibly-relative PeerTube path. */
export function thumbUrl(origin: string, path?: string): string | undefined {
  if (!path) return undefined;
  if (/^https?:/i.test(path)) return path; // already a full URL
  return `${origin}${path.startsWith("/") ? "" : "/"}${path}`;
}

function toMediaItem(video: PeerTubeVideo): MediaItem {
  const origin = new URL(video.url).origin;
  return {
    id: `peertube:${video.uuid}`,
    platformId: "peertube",
    title: video.name,
    creator: video.channel?.displayName ?? "PeerTube",
    url: video.url,
    thumbnail: thumbUrl(origin, video.thumbnailPath),
    embedUrl: video.embedPath ? `${origin}${video.embedPath.startsWith("/") ? "" : "/"}${video.embedPath}` : undefined,
    description: video.description,
    tags: video.tags?.length ? video.tags : undefined,
    durationSeconds: video.duration,
    views: video.views,
    likes: video.likes,
    publishedAt: video.publishedAt,
    isLive: Boolean(video.isLive),
    kind: video.isLive ? "live" : kindFor(video.duration),
  };
}

async function queryInstance(host: string, params: QueryParams): Promise<MediaItem[]> {
  const data = await requestJson<PeerTubeListResponse>(
    buildUrl(`https://${host}/api/v1/videos`, { count: "15", ...params }),
    { revalidate: 900 },
  );
  return (data.data ?? []).map(toMediaItem);
}

async function queryAll(params: QueryParams): Promise<MediaItem[]> {
  const results = await Promise.allSettled(INSTANCES.map((host) => queryInstance(host, params)));
  if (results.every((result) => result.status === "rejected")) {
    throw new ProviderError("No PeerTube instance responded");
  }
  const items = results.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
  const unique = new Map(items.map((item) => [item.id, item] as const));
  return [...unique.values()];
}

function languageParams(country: CountryConfig): QueryParams {
  return country.languages.length > 0 ? { "languageOneOf[]": [...country.languages] } : {};
}

export const peertubeProvider: Provider = {
  id: "peertube",
  name: "PeerTube",
  requiredEnv: [],
  feeds: ["trending", "latest", "popular", "live"],
  countries: "all",
  fetchFeed: async (filter, country) => {
    if (filter === "live") return queryAll({ ...languageParams(country), isLive: "true", sort: "-views" });
    const sort = sortFor(filter);
    return sort ? queryAll({ ...languageParams(country), sort }) : [];
  },
  fetchSearch: (query, country) => queryAll({ ...languageParams(country), search: query }),
};
