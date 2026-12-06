import { getJSON } from "./http";
import { formatCount, formatDuration, timeAgo, toUnix } from "./format";
import type { Provider, ProviderContext, Video } from "./types";

/**
 * PeerTube federation. Uses Sepia Search (global index of PeerTube instances) and
 * falls back to a large instance's own API. No key required.
 */

const SEPIA = "https://sepiasearch.org";
const FALLBACK_INSTANCE = "https://framatube.org";

interface PtVideo {
  uuid: string;
  name: string;
  views?: number;
  likes?: number;
  duration?: number;
  isLive?: boolean;
  publishedAt?: string;
  thumbnailUrl?: string;
  thumbnailPath?: string;
  previewPath?: string;
  embedUrl?: string;
  embedPath?: string;
  url?: string;
  channel?: { displayName?: string; host?: string };
  account?: { displayName?: string };
}

function toVideo(v: PtVideo, instance?: string): Video {
  const host = v.channel?.host ? `https://${v.channel.host}` : instance;
  const abs = (p?: string) => (p ? (p.startsWith("http") ? p : host ? `${host}${p}` : undefined) : undefined);
  const embed = v.embedUrl ?? abs(v.embedPath) ?? (host ? `${host}/videos/embed/${v.uuid}` : undefined);
  return {
    id: v.uuid,
    title: v.name,
    channel: v.channel?.displayName ?? v.account?.displayName ?? "PeerTube",
    platformId: "peertube",
    views: formatCount(v.views),
    duration: v.isLive ? "LIVE" : formatDuration(v.duration ?? 0),
    likes: formatCount(v.likes),
    timeAgo: timeAgo(toUnix(v.publishedAt)),
    thumbnail: v.thumbnailUrl ?? abs(v.previewPath) ?? abs(v.thumbnailPath),
    videoUrl: v.url ?? (host ? `${host}/w/${v.uuid}` : undefined),
    embedUrl: embed,
    viewCount: v.views ?? 0,
    publishedAt: toUnix(v.publishedAt),
    isLive: v.isLive,
  };
}

async function sepia(params: Record<string, string>, ctx: ProviderContext, revalidate: number): Promise<Video[]> {
  const qs = new URLSearchParams({
    count: "24",
    nsfw: "false",
    languageOneOf: ctx.region.langs.join(","),
    ...params,
  });
  // repeated array params for languages
  const url = new URL(`${SEPIA}/api/v1/search/videos`);
  for (const [k, v] of qs) {
    if (k === "languageOneOf") v.split(",").forEach((l) => url.searchParams.append("languageOneOf[]", l));
    else url.searchParams.set(k, v);
  }
  const data = await getJSON<{ data?: PtVideo[] }>(url.toString(), { signal: ctx.signal, revalidate });
  return (data.data ?? []).map((v) => toVideo(v));
}

async function instanceList(sort: string, ctx: ProviderContext, revalidate: number): Promise<Video[]> {
  const url = new URL(`${FALLBACK_INSTANCE}/api/v1/videos`);
  url.searchParams.set("count", "24");
  url.searchParams.set("sort", sort);
  url.searchParams.set("nsfw", "false");
  const data = await getJSON<{ data?: PtVideo[] }>(url.toString(), { signal: ctx.signal, revalidate });
  return (data.data ?? []).map((v) => toVideo(v, FALLBACK_INSTANCE));
}

export const peertube: Provider = {
  id: "peertube",
  name: "PeerTube",
  env: [],
  docs: "https://docs.joinpeertube.org/api-rest-reference.html",
  kinds: ["trending", "popular", "latest", "live"],
  canSearch: true,
  regional: false,
  cap: 6,

  async feed(kind, ctx) {
    const week = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const attempt = async (): Promise<Video[]> => {
      switch (kind) {
        case "trending":
        case "popular":
          return sepia({ sort: "-views", startDate: week }, ctx, 900);
        case "latest":
          return sepia({ sort: "-publishedAt" }, ctx, 600);
        case "live":
          return sepia({ sort: "-views", isLive: "true" }, ctx, 300);
        default:
          return [];
      }
    };
    try {
      const out = await attempt();
      if (out.length > 0 || kind === "live") return out;
    } catch {
      if (kind === "live") throw new Error("Sepia Search unavailable");
    }
    return instanceList(kind === "latest" ? "-publishedAt" : kind === "popular" ? "-views" : "-trending", ctx, 900);
  },

  async search(query, ctx) {
    return sepia({ search: query, sort: "-match", count: "15" }, ctx, 300);
  },
};
