import { getJSON } from "./http";
import { formatCount, formatDuration, timeAgo, toUnix } from "./format";
import type { Provider, ProviderContext, Video } from "./types";

/** Rutube public API (no key). Russian-language content. */

interface RtItem {
  id: string;
  title: string;
  thumbnail_url?: string;
  duration?: number;
  hits?: number;
  created_ts?: string;
  author?: { name?: string };
  video_url?: string;
}

function toVideo(v: RtItem): Video {
  return {
    id: v.id,
    title: v.title,
    channel: v.author?.name ?? "Rutube",
    platformId: "rutube",
    views: formatCount(v.hits),
    duration: formatDuration(v.duration ?? 0),
    likes: "0",
    timeAgo: timeAgo(toUnix(v.created_ts)),
    thumbnail: v.thumbnail_url,
    videoUrl: v.video_url ?? `https://rutube.ru/video/${v.id}/`,
    embedUrl: `https://rutube.ru/play/embed/${v.id}`,
    viewCount: v.hits ?? 0,
    publishedAt: toUnix(v.created_ts),
  };
}

async function run(q: string, ctx: ProviderContext, revalidate: number): Promise<Video[]> {
  const data = await getJSON<{ results?: RtItem[] }>(
    `https://rutube.ru/api/search/video/?query=${encodeURIComponent(q)}&format=json`,
    { signal: ctx.signal, revalidate },
  );
  return (data.results ?? []).slice(0, 20).map(toVideo);
}

export const rutube: Provider = {
  id: "rutube",
  name: "Rutube",
  env: [],
  docs: "https://rutube.ru/api/swagger/",
  kinds: ["trending"],
  canSearch: true,
  regional: true,
  feedRegions: ["RU"],

  async feed(kind, ctx) {
    return kind === "trending" ? run("популярное", ctx, 900) : [];
  },

  async search(q, ctx) {
    return run(q, ctx, 300);
  },
};
