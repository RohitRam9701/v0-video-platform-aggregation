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

export function mergeWebResults(results: AtlasWebResult[]): AtlasWebResult[] {
  const merged = new Map<string, AtlasWebResult>();
  for (const item of results) {
    const canonical = canonicalizeUrl(item.url);
    if (!canonical) continue;
    const existing = merged.get(canonical);
    if (existing) {
      existing.discoveredBy = [...new Set([...existing.discoveredBy, ...item.discoveredBy])];
      if (!existing.snippet && item.snippet) existing.snippet = item.snippet;
      if (!existing.publishedAt && item.publishedAt) existing.publishedAt = item.publishedAt;
      if (existing.resultType === "website" && item.resultType === "article") existing.resultType = "article";
    } else {
      merged.set(canonical, { ...item, id: canonical, url: canonical, discoveredBy: [...new Set(item.discoveredBy)] });
    }
  }
  return [...merged.values()];
}

export function mergeVideoResults(results: AtlasVideoResult[]): AtlasVideoResult[] {
  const merged = new Map<string, AtlasVideoResult>();
  for (const item of results) {
    const canonical = canonicalizeUrl(item.url);
    if (!canonical) continue;
    const existing = merged.get(canonical);
    if (existing) {
      existing.discoveredBy = [...new Set([...existing.discoveredBy, ...item.discoveredBy])];
      if (!existing.snippet && item.snippet) existing.snippet = item.snippet;
      if (!existing.thumbnail && item.thumbnail) existing.thumbnail = item.thumbnail;
    } else {
      merged.set(canonical, { ...item, id: canonical, url: canonical, discoveredBy: [...new Set(item.discoveredBy)] });
    }
  }
  return [...merged.values()];
}
