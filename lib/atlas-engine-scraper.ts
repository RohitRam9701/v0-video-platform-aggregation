import { SEARCH_ENGINES } from "@/lib/discovery-agent";
import { sourceDomain, type AtlasVideoResult, type AtlasWebResult } from "@/lib/atlas-evidence";

export type EngineSearchStatus = {
  id: string;
  name: string;
  state: "ok" | "empty" | "blocked" | "error" | "unparsed";
  count: number;
  durationMs: number;
  httpStatus?: number;
  message?: string;
};

type EngineSearchResult = {
  videos: AtlasVideoResult[];
  articles: AtlasWebResult[];
  statuses: EngineSearchStatus[];
};

const REQUEST_TIMEOUT_MS = 8_000;
const MAX_RESULTS_PER_ENGINE = 20;
const MAX_HTML_BYTES = 2_000_000;
const USER_AGENT = "OmniVid-Atlas/1.0 (+https://github.com/RohitRam9701/v0-video-platform-aggregation; metasearch result retrieval)";

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)));
}

function plainText(html: string): string {
  return decodeHtml(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
}

function unwrapRedirect(href: string, base: URL): URL | null {
  try {
    let url = new URL(decodeHtml(href), base);
    const bingRedirect = url.hostname.includes("bing.com") ? url.searchParams.get("u") : null;\n    if (bingRedirect?.startsWith("a1")) {\n      try { url = new URL(Buffer.from(bingRedirect.slice(2), "base64").toString("utf8")); } catch { /* keep the Bing redirect URL */ }\n    }\n    const redirect = url.searchParams.get("url") ?? url.searchParams.get("q") ?? url.searchParams.get("uddg");
    if (redirect && (url.pathname === "/url" || url.pathname === "/redirect" || url.hostname.includes("duckduckgo.com"))) {
      try { url = new URL(redirect); } catch { /* retain the original URL */ }
    }
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (url.hostname === base.hostname || url.hostname.endsWith("." + base.hostname)) return null;
    if (/google\.[^/]+$/.test(url.hostname) && url.pathname === "/url") return null;
    return url;
  } catch { return null; }
}

function extractAnchors(html: string, base: URL, engineId: string): Array<{ url: string; title: string; snippet: string; publishedAt?: string }> {
  const output: Array<{ url: string; title: string; snippet: string }> = [];
  const cleaned = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ");
  const anchors = cleaned.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) ?? [];
  for (const anchor of anchors) {
    const href = anchor.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const rawHref = href?.[1] ?? href?.[2] ?? href?.[3];
    if (!rawHref) continue;
    const url = unwrapRedirect(rawHref, base);
    if (!url) continue;
    const title = plainText(anchor);
    if (title.length < 12 || title.length > 260) continue;
    if (/^(cache|translate|feedback|sign in|log in|images|videos|news|maps|settings|help|privacy|terms|next|previous)$/i.test(title)) continue;
    const index = cleaned.indexOf(anchor);
    const parent = cleaned.slice(Math.max(0, index - 900), Math.min(cleaned.length, index + anchor.length + 1100));
    const anchorTag = anchor.match(/^<a\b([^>]*)>/i)?.[1] ?? "";
    const anchorClass = anchorTag.match(/\bclass\s*=\s*["']([^"']+)["']/i)?.[1] ?? "";
    const hasHeading = /<h[1-4]\b/i.test(anchor);
    const hasResultMarker = /result|algo|snippet|search-result|web-result|b_algo|result__a|result-title|w-gl__result|mw-search-result/i.test(anchorClass + " " + parent.slice(0, 900));
    const engineSpecificMarker =
      engineId === "google" ? hasHeading || /MjjYud|yuRUbf/i.test(parent) :
      engineId === "bing" ? /b_algo|b_title/i.test(parent) :
      engineId.startsWith("duckduckgo") ? /result__a|result-link|results_links/i.test(anchorClass + " " + parent) :
      engineId === "wikipedia" ? /mw-search-result-heading/i.test(parent) :
      hasHeading || hasResultMarker;
    if (!engineSpecificMarker) continue;
    const snippet = plainText(parent).replace(title, "").slice(0, 420);
    const publishedAt = parent.match(/<time\b[^>]*datetime=["']([^"']+)["']/i)?.[1];
    output.push({ url: url.toString(), title, snippet, publishedAt });
    if (output.length >= MAX_RESULTS_PER_ENGINE) break;
  }
  // Search result providers often emit their result cards as JSON-LD or embedded JSON.
  if (output.length === 0 && ["wikipedia"].includes(engineId)) {
    const jsonLd = cleaned.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
    if (jsonLd) {
      try {
        const data = JSON.parse(jsonLd[1]);
        const items = data?.itemListElement ?? [];
        for (const entry of items.slice(0, MAX_RESULTS_PER_ENGINE)) {
          const item = entry.item ?? entry;
          if (item.url && item.name) output.push({ url: item.url, title: item.name, snippet: item.description ?? "" });
        }
      } catch { /* malformed embedded JSON is not a result */ }
    }
  }
  return output;
}

function looksLikeVideo(url: string, engineKind: string): boolean {
  if (engineKind === "video") return true;
  try {
    const parsed = new URL(url);
    return /(^|\.)youtube\.com$|(^|\.)youtu\.be$|(^|\.)vimeo\.com$|(^|\.)dailymotion\.com$|(^|\.)twitch\.tv$|(^|\.)odysee\.com$|(^|\.)peertube\./i.test(parsed.hostname) ||
      /\/(watch|video|videos|shorts)\//i.test(parsed.pathname);
  } catch { return false; }
}

async function searchOne(engine: { id: string; name: string; kind?: string; searchUrl: (query: string, countryCode: string) => string }, query: string, country: string) {
  const started = Date.now();
  try {
    const searchUrl = engine.searchUrl(query, country);
    const target = new URL(searchUrl);
    const response = await fetch(searchUrl, {
      method: "GET",
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8", "Accept-Language": country.toLowerCase() + ",en;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      const state = response.status === 401 || response.status === 403 || response.status === 429 ? "blocked" : "error";
      return { videos: [], articles: [], status: { id: engine.id, name: engine.name, state, count: 0, durationMs: Date.now() - started, httpStatus: response.status, message: "The engine declined or could not serve this automated request. Atlas does not bypass access controls." } satisfies EngineSearchStatus };
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
      return { videos: [], articles: [], status: { id: engine.id, name: engine.name, state: "unparsed", count: 0, durationMs: Date.now() - started, httpStatus: response.status, message: "The engine returned a non-HTML response that has no configured parser." } satisfies EngineSearchStatus };
    }
    const html = (await response.text()).slice(0, MAX_HTML_BYTES);
    const records = extractAnchors(html, new URL(response.url || target), engine.id);
    const videos: AtlasVideoResult[] = [];
    const articles: AtlasWebResult[] = [];
    for (const record of records) {
      const domain = sourceDomain(record.url);
      if (looksLikeVideo(record.url, engine.kind ?? "")) {
        videos.push({ id: record.url, title: record.title, url: record.url, snippet: record.snippet, platform: domain, publishedAt: record.publishedAt, discoveredBy: [engine.name] });
      } else {
        articles.push({ id: record.url, title: record.title, url: record.url, snippet: record.snippet, domain, publishedAt: record.publishedAt, resultType: /\/(news|article|story)\//i.test(new URL(record.url).pathname) ? "article" : "website", discoveredBy: [engine.name], originalSource: domain });
      }
    }
    const count = videos.length + articles.length;
    const explicitlyEmpty = /no results|did not match any documents|nothing found|0 results|no web pages found/i.test(plainText(html).slice(0, 30000));
    const state = count ? "ok" : explicitlyEmpty ? "empty" : "unparsed";
    return { videos, articles, status: { id: engine.id, name: engine.name, state, count, durationMs: Date.now() - started, httpStatus: response.status, message: count || explicitlyEmpty ? undefined : "The page loaded, but its result structure was not recognised. This is not counted as a confirmed zero-result search." } satisfies EngineSearchStatus };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed.";
    const timedOut = /timeout|abort/i.test(message);
    return { videos: [], articles: [], status: { id: engine.id, name: engine.name, state: timedOut ? "error" : "error", count: 0, durationMs: Date.now() - started, message: timedOut ? "Request timed out." : message.slice(0, 180) } satisfies EngineSearchStatus };
  }
}

export async function searchRegisteredEngines(query: string, country: string): Promise<EngineSearchResult> {
  // Every directory entry is queried. The selected country is passed into each engine URL builder; regional entries are not silently skipped.\n  const engines = SEARCH_ENGINES;
  const videos: AtlasVideoResult[] = [];
  const articles: AtlasWebResult[] = [];
  const statuses: EngineSearchStatus[] = [];
  const concurrency = 8;
  for (let offset = 0; offset < engines.length; offset += concurrency) {
    const batch = engines.slice(offset, offset + concurrency);
    const outcomes = await Promise.all(batch.map(engine => searchOne(engine, query, country)));
    for (const outcome of outcomes) {
      videos.push(...outcome.videos);
      articles.push(...outcome.articles);
      statuses.push(outcome.status);
    }
  }
  return { videos, articles, statuses };
}
