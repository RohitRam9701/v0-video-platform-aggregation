import { getJSON } from "./http";
import { formatCount, formatDuration, timeAgo, toUnix } from "./format";
import type { Provider, ProviderContext, Video } from "./types";

/** Vimeo API. Requires VIMEO_ACCESS_TOKEN (a "public" scope personal access token is enough). */

interface VimeoVideo {
  uri: string;
  name: string;
  link: string;
  duration?: number;
  created_time?: string;
  user?: { name?: string };
  stats?: { plays?: number | null };
  metadata?: { connections?: { likes?: { total?: number } } };
  pictures?: { base_link?: string; sizes?: { width: number; link: string }[] };
  player_embed_url?: string;
}

function toVideo(v: VimeoVideo): Video {
  const id = v.uri.split("/").pop() ?? v.uri;
  const sizes = v.pictures?.sizes ?? [];
  const thumb = sizes.find((s) => s.width >= 640)?.link ?? sizes[sizes.length - 1]?.link ?? v.pictures?.base_link;
  return {
    id,
    title: v.name,
    channel: v.user?.name ?? "Vimeo",
    platformId: "vimeo",
    views: formatCount(v.stats?.plays ?? 0),
    duration: formatDuration(v.duration ?? 0),
    likes: formatCount(v.metadata?.connections?.likes?.total),
    timeAgo: timeAgo(toUnix(v.created_time)),
    thumbnail: thumb,
    videoUrl: v.link,
    embedUrl: `https://player.vimeo.com/video/${id}`,
    viewCount: v.stats?.plays ?? 0,
    publishedAt: toUnix(v.created_time),
  };
}

async function api(path: string, ctx: ProviderContext, revalidate: number): Promise<Video[]> {
  const data = await getJSON<{ data?: VimeoVideo[] }>(`https://api.vimeo.com${path}`, {
    headers: {
      Authorization: `Bearer ${process.env.VIMEO_ACCESS_TOKEN ?? ""}`,
      Accept: "application/vnd.vimeo.*+json;version=3.4",
    },
    signal: ctx.signal,
    revalidate,
  });
  return (data.data ?? []).map(toVideo);
}

const FIELDS = "uri,name,link,duration,created_time,user.name,stats.plays,metadata.connections.likes.total,pictures.base_link,pictures.sizes";

export const vimeo: Provider = {
  id: "vimeo",
  name: "Vimeo",
  env: ["VIMEO_ACCESS_TOKEN"],
  docs: "https://developer.vimeo.com/api/guides/start",
  kinds: ["trending", "popular", "latest"],
  canSearch: true,
  regional: false,
  cap: 6,

  async feed(kind, ctx) {
    const base = `/channels/staffpicks/videos?per_page=24&fields=${FIELDS}`;
    if (kind === "latest") return api(`${base}&sort=date&direction=desc`, ctx, 900);
    if (kind === "popular") return api(`${base}&sort=plays&direction=desc`, ctx, 900);
    if (kind === "trending") return api(`${base}&sort=default`, ctx, 900);
    return [];
  },

  async search(query, ctx) {
    return api(`/videos?query=${encodeURIComponent(query)}&per_page=15&sort=relevant&fields=${FIELDS}`, ctx, 300);
  },
};
