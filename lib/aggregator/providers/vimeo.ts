import { buildUrl, requestJson, type QueryParams } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor, toCount } from "../utils";
import { requireEnv, type Provider } from "./base";

const API_URL = "https://api.vimeo.com/videos";
const MIN_THUMBNAIL_WIDTH = 640;

interface VimeoPicture {
  width: number;
  link: string;
}

interface VimeoVideo {
  uri: string;
  name?: string;
  description?: string;
  link?: string;
  duration?: number;
  release_time?: string;
  created_time?: string;
  stats?: { plays?: number };
  metadata?: { connections?: { likes?: { total?: number } } };
  pictures?: { sizes?: VimeoPicture[] };
  user?: { name?: string };
}

interface VimeoListResponse {
  data?: VimeoVideo[];
}

function sortFor(filter: FeedFilter): string | undefined {
  switch (filter) {
    case "trending":
    case "popular":
      return "plays";
    case "latest":
      return "date";
    default:
      return undefined;
  }
}

function toMediaItem(video: VimeoVideo): MediaItem {
  const id = video.uri.split("/").pop() ?? video.uri;
  const sizes = video.pictures?.sizes ?? [];
  const thumbnail = (sizes.find((size) => size.width >= MIN_THUMBNAIL_WIDTH) ?? sizes[sizes.length - 1])?.link;
  return {
    id: `vimeo:${id}`,
    platformId: "vimeo",
    title: video.name ?? "Untitled video",
    creator: video.user?.name ?? "Vimeo",
    url: video.link ?? `https://vimeo.com/${id}`,
    thumbnail,
    embedUrl: `https://player.vimeo.com/video/${id}`,
    description: video.description,
    durationSeconds: video.duration,
    views: toCount(video.stats?.plays),
    likes: toCount(video.metadata?.connections?.likes?.total),
    publishedAt: video.release_time ?? video.created_time,
    isLive: false,
    kind: kindFor(video.duration),
  };
}

async function list(params: QueryParams): Promise<MediaItem[]> {
  const token = requireEnv("VIMEO_ACCESS_TOKEN");
  // Vimeo requires `direction` to accompany `sort`. Sending `direction`
  // without `sort` triggers HTTP 400 "invalid parameter" (error 2204).
  // Only include direction when sort is present.
  const hasSort = params.sort !== undefined;
  const baseParams: QueryParams = { per_page: "30" };
  if (hasSort) baseParams.direction = "desc";
  const data = await requestJson<VimeoListResponse>(
    buildUrl(API_URL, { ...baseParams, ...params }),
    {
      headers: {
        Accept: "application/vnd.vimeo.*+json;version=3.4",
        Authorization: `Bearer ${token}`,
      },
      revalidate: 900,
    },
  );
  return (data.data ?? []).map(toMediaItem);
}

export const vimeoProvider: Provider = {
  id: "vimeo",
  name: "Vimeo",
  requiredEnv: ["VIMEO_ACCESS_TOKEN"],
  feeds: ["trending", "latest", "popular"],
  countries: "all",
  fetchFeed: async (filter, country) => {
    const sort = sortFor(filter);
    return sort ? list({ sort, query: country.keyword || undefined }) : [];
  },
  // Vimeo /videos only accepts sort = date | plays | likes. "relevant"
  // is NOT valid and returns HTTP 400. Omit sort for default relevance.
  fetchSearch: (query) => list({ query }),
};
