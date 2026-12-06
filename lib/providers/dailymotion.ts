import { getJSON } from "./http";
import { formatCount, formatDuration, timeAgo } from "./format";
import type { Provider, ProviderContext, Video } from "./types";

/** Dailymotion Data API (public, no key needed for public videos). */

interface DmVideo {
  id: string;
  title: string;
  "owner.screenname"?: string;
  views_total?: number;
  duration?: number;
  thumbnail_480_url?: string;
  created_time?: number;
  likes_total?: number;
}

const FIELDS = "id,title,owner.screenname,views_total,duration,thumbnail_480_url,created_time,likes_total";

function toVideo(v: DmVideo, shorts: boolean): Video {
  return {
    id: v.id,
    title: v.title,
    channel: v["owner.screenname"] ?? "Dailymotion",
    platformId: "dailymotion",
    views: formatCount(v.views_total),
    duration: formatDuration(v.duration ?? 0),
    likes: formatCount(v.likes_total),
    timeAgo: timeAgo(v.created_time),
    thumbnail: v.thumbnail_480_url,
    videoUrl: `https://www.dailymotion.com/video/${v.id}`,
    embedUrl: `https://www.dailymotion.com/embed/video/${v.id}`,
    viewCount: v.views_total ?? 0,
    publishedAt: v.created_time,
    vertical: shorts,
  };
}

async function list(params: Record<string, string>, ctx: ProviderContext, revalidate: number, shorts = false) {
  const qs = new URLSearchParams({
    fields: FIELDS,
    limit: "24",
    family_filter: "true",
    country: ctx.region.code,
    languages: ctx.region.langs.join(","),
    ...params,
  });
  const data = await getJSON<{ list?: DmVideo[] }>(`https://api.dailymotion.com/videos?${qs}`, {
    signal: ctx.signal,
    revalidate,
  });
  return (data.list ?? []).map((v) => toVideo(v, shorts));
}

export const dailymotion: Provider = {
  id: "dailymotion",
  name: "Dailymotion",
  env: [],
  docs: "https://developers.dailymotion.com/",
  kinds: ["trending", "popular", "latest", "shorts"],
  canSearch: true,
  regional: true,

  async feed(kind, ctx) {
    switch (kind) {
      case "trending":
        return list({ sort: "trending" }, ctx, 900);
      case "popular":
        return list({ sort: "visited-today" }, ctx, 900);
      case "latest":
        return list({ sort: "recent" }, ctx, 600);
      case "shorts":
        return list({ sort: "trending", shorter_than: "1" }, ctx, 1800, true);
      default:
        return [];
    }
  },

  async search(query, ctx) {
    return list({ search: query, sort: "relevance", limit: "20" }, ctx, 300);
  },
};
