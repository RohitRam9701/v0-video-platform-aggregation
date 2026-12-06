import { getJSON } from "./http";
import { formatCount, formatDuration, timeAgo, toUnix } from "./format";
import type { Provider, ProviderContext, Video } from "./types";

/** Niconico Snapshot Search API v2 (official, no key). Japanese content. */

interface NicoItem {
  contentId: string;
  title: string;
  viewCount?: number;
  likeCounter?: number;
  lengthSeconds?: number;
  startTime?: string;
  thumbnailUrl?: string;
}

function toVideo(v: NicoItem): Video {
  return {
    id: v.contentId,
    title: v.title,
    channel: "Niconico",
    platformId: "niconico",
    views: formatCount(v.viewCount),
    duration: formatDuration(v.lengthSeconds ?? 0),
    likes: formatCount(v.likeCounter),
    timeAgo: timeAgo(toUnix(v.startTime)),
    thumbnail: v.thumbnailUrl,
    videoUrl: `https://www.nicovideo.jp/watch/${v.contentId}`,
    embedUrl: `https://embed.nicovideo.jp/watch/${v.contentId}`,
    viewCount: v.viewCount ?? 0,
    publishedAt: toUnix(v.startTime),
  };
}

async function run(q: string, sort: string, ctx: ProviderContext, revalidate: number): Promise<Video[]> {
  const qs = new URLSearchParams({
    q,
    targets: "title,tags",
    fields: "contentId,title,viewCount,likeCounter,lengthSeconds,startTime,thumbnailUrl",
    _sort: sort,
    _limit: "20",
    _context: "omnivid",
  });
  const data = await getJSON<{ data?: NicoItem[] }>(
    `https://snapshot.search.nicovideo.jp/api/v2/snapshot/video/contents/search?${qs}`,
    { signal: ctx.signal, revalidate },
  );
  return (data.data ?? []).map(toVideo);
}

export const niconico: Provider = {
  id: "niconico",
  name: "Niconico",
  env: [],
  docs: "https://site.nicovideo.jp/search-api-docs/snapshot",
  kinds: ["popular", "latest"],
  canSearch: true,
  regional: true,
  feedRegions: ["JP"],

  async feed(kind, ctx) {
    if (kind === "popular") return run("アニメ", "-viewCounter", ctx, 3600);
    if (kind === "latest") return run("アニメ", "-startTime", ctx, 900);
    return [];
  },

  async search(q, ctx) {
    return run(q, "-viewCounter", ctx, 300);
  },
};
