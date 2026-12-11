import { ProviderError, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor } from "../utils";
import type { Provider } from "./base";

const POPULAR_URL = "https://api.bilibili.com/x/web-interface/popular?ps=30&pn=1";

interface BilibiliVideo {
  bvid: string;
  title: string;
  pic?: string;
  duration?: number;
  owner?: { name?: string };
  desc?: string;
  stat?: { view?: number; like?: number };
  pubdate?: number;
}

interface BilibiliPopularResponse {
  code: number;
  message?: string;
  data?: { list?: BilibiliVideo[] };
}

/** Normalize a Bilibili picture URL to a safe https URL. Handles protocol
 *  relative (//host/path) and http:// prefixes. Returns undefined when absent. */
export function normalizePic(pic?: string): string | undefined {
  if (!pic) return undefined;
  return pic.replace(/^http:/, "https:").replace(/^\/\//, "https://");
}

function toMediaItem(video: BilibiliVideo): MediaItem {
  return {
    id: `bilibili:${video.bvid}`,
    platformId: "bilibili",
    title: video.title,
    creator: video.owner?.name ?? "Bilibili",
    url: `https://www.bilibili.com/video/${video.bvid}`,
    thumbnail: normalizePic(video.pic),
    embedUrl: `https://player.bilibili.com/player.html?bvid=${video.bvid}&high_quality=1`,
    description: video.desc,
    durationSeconds: video.duration,
    views: video.stat?.view,
    likes: video.stat?.like,
    publishedAt: video.pubdate ? new Date(video.pubdate * 1000).toISOString() : undefined,
    isLive: false,
    kind: kindFor(video.duration),
  };
}

async function popular(): Promise<MediaItem[]> {
  const data = await requestJson<BilibiliPopularResponse>(POPULAR_URL, { revalidate: 900 });
  if (data.code !== 0) throw new ProviderError(data.message ?? `Bilibili error ${data.code}`);
  return (data.data?.list ?? []).map(toMediaItem);
}

export const bilibiliProvider: Provider = {
  id: "bilibili",
  name: "Bilibili",
  requiredEnv: [],
  feeds: ["trending"],
  countries: ["WORLD"],
  fetchFeed: async (filter: FeedFilter) => (filter === "trending" ? popular() : []),
};
