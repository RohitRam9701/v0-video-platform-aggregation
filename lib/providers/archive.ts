import { getJSON } from "./http";
import { formatCount, timeAgo, toUnix } from "./format";
import type { Provider, ProviderContext, Video } from "./types";

/** Internet Archive public-domain collections (no key). */

interface IaDoc {
  identifier: string;
  title?: string;
  creator?: string | string[];
  downloads?: number;
  publicdate?: string;
}

function toVideo(d: IaDoc): Video {
  const creator = Array.isArray(d.creator) ? d.creator[0] : d.creator;
  return {
    id: d.identifier,
    title: d.title ?? d.identifier,
    channel: creator ?? "Internet Archive",
    platformId: "internet-archive",
    views: formatCount(d.downloads),
    duration: "",
    likes: "0",
    timeAgo: timeAgo(toUnix(d.publicdate)),
    thumbnail: `https://archive.org/services/img/${d.identifier}`,
    videoUrl: `https://archive.org/details/${d.identifier}`,
    embedUrl: `https://archive.org/embed/${d.identifier}`,
    viewCount: d.downloads ?? 0,
    publishedAt: toUnix(d.publicdate),
  };
}

async function query(q: string, sort: string, rows: number, ctx: ProviderContext, revalidate: number): Promise<Video[]> {
  const qs = new URLSearchParams({ q, rows: String(rows), page: "1", output: "json", sort });
  ["identifier", "title", "creator", "downloads", "publicdate"].forEach((f) => qs.append("fl[]", f));
  const data = await getJSON<{ response?: { docs?: IaDoc[] } }>(`https://archive.org/advancedsearch.php?${qs}`, {
    signal: ctx.signal,
    revalidate,
  });
  return (data.response?.docs ?? []).map(toVideo);
}

/** Curated public-domain collections only; open community uploads contain pirated recent films. */
const CURATED = "collection:(feature_films OR classic_tv OR prelinger OR silent_films OR film_noir OR animationandcartoons OR classic_cartoons)";

function langClause(ctx: ProviderContext): string {
  const langs = ctx.region.archiveLangs ?? [];
  return langs.length ? ` AND language:(${langs.map((l) => `"${l}"`).join(" OR ")})` : "";
}

export const archive: Provider = {
  id: "internet-archive",
  name: "Internet Archive",
  env: [],
  docs: "https://archive.org/developers/",
  kinds: ["popular"],
  canSearch: true,
  regional: true,
  cap: 6,

  async feed(kind, ctx) {
    if (kind !== "popular") return [];
    return query(`mediatype:movies AND ${CURATED}${langClause(ctx)}`, "downloads desc", 12, ctx, 3600);
  },

  async search(q, ctx) {
    const safe = q.replace(/["\\]/g, " ").trim();
    return query(`mediatype:movies AND ${CURATED} AND (title:(${safe}) OR subject:(${safe}))`, "downloads desc", 10, ctx, 600);
  },
};
