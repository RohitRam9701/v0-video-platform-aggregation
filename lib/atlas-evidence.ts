export interface AtlasWebResult {
  id: string;
  title: string;
  url: string;
  snippet: string;
  domain: string;
  publishedAt?: string;
  resultType: "article" | "website";
  discoveredBy: string[];
  originalSource: string;
  score?: number;
}

export interface AtlasVideoResult {
  id: string;
  title: string;
  url: string;
  snippet: string;
  thumbnail?: string;
  creator?: string;
  platform: string;
  views?: number;
  likes?: number;
  durationSeconds?: number;
  publishedAt?: string;
  discoveredBy: string[];
  discoveredVia?: Array<"video-provider" | "search-engine">;
  score?: number;
}

export function canonicalizeUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$|ref_src$|mc_cid$|mc_eid$)/i.test(key)) url.searchParams.delete(key);
    }
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    // One YouTube video has many URL forms; collapse them so it is listed once.
    const youtubeId = url.hostname === "youtu.be" ? url.pathname.slice(1)
      : /^(m\.|music\.)?youtube\.com$/.test(url.hostname)
        ? url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? (url.pathname === "/watch" ? url.searchParams.get("v") : null)
        : null;
    if (youtubeId) return "https://youtube.com/watch?v=" + youtubeId;
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/$/, "");
    return url.toString();
  } catch {
    return null;
  }
}

export function sourceDomain(raw: string): string {
  try { return new URL(raw).hostname.toLowerCase().replace(/^www\./, ""); }
  catch { return "unknown"; }
}

/** Reciprocal rank fusion: high positions and agreement between sources both raise the score. */
function rankScorer() {
  const positions = new Map<string, number>();
  return (discoveredBy: string[]) => {
    const source = discoveredBy[0] ?? "";
    const position = positions.get(source) ?? 0;
    positions.set(source, position + 1);
    return 1 / (60 + position);
  };
}

export function mergeWebResults(results: AtlasWebResult[]): AtlasWebResult[] {
  const merged = new Map<string, AtlasWebResult>();
  const scoreOf = rankScorer();
  for (const item of results) {
    const canonical = canonicalizeUrl(item.url);
    if (!canonical) continue;
    const score = scoreOf(item.discoveredBy);
    const existing = merged.get(canonical);
    if (existing) {
      existing.score = (existing.score ?? 0) + score;
      existing.discoveredBy = [...new Set([...existing.discoveredBy, ...item.discoveredBy])];
      if (!existing.snippet && item.snippet) existing.snippet = item.snippet;
      if (!existing.publishedAt && item.publishedAt) existing.publishedAt = item.publishedAt;
      if (existing.resultType === "website" && item.resultType === "article") existing.resultType = "article";
    } else {
      merged.set(canonical, { ...item, id: canonical, url: canonical, score, discoveredBy: [...new Set(item.discoveredBy)] });
    }
  }
  return [...merged.values()];
}

export function mergeVideoResults(results: AtlasVideoResult[]): AtlasVideoResult[] {
  const merged = new Map<string, AtlasVideoResult>();
  const scoreOf = rankScorer();
  for (const item of results) {
    const canonical = canonicalizeUrl(item.url);
    if (!canonical) continue;
    const score = scoreOf(item.discoveredBy);
    const existing = merged.get(canonical);
    if (existing) {
      existing.score = (existing.score ?? 0) + score;
      existing.discoveredBy = [...new Set([...existing.discoveredBy, ...item.discoveredBy])];
      existing.discoveredVia = [...new Set([...(existing.discoveredVia ?? []), ...(item.discoveredVia ?? [])])];
      if (!existing.snippet && item.snippet) existing.snippet = item.snippet;
      if (!existing.thumbnail && item.thumbnail) existing.thumbnail = item.thumbnail;
      existing.creator ??= item.creator;
      existing.views ??= item.views;
      existing.likes ??= item.likes;
      existing.durationSeconds ??= item.durationSeconds;
      existing.publishedAt ??= item.publishedAt;
    } else {
      merged.set(canonical, { ...item, id: canonical, url: canonical, score, discoveredBy: [...new Set(item.discoveredBy)] });
    }
  }
  return [...merged.values()];
}
