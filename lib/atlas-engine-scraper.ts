import { SEARCH_ENGINES } from "@/lib/discovery-agent";
import { sourceDomain, type AtlasVideoResult, type AtlasWebResult } from "@/lib/atlas-evidence";
import { parseWikipediaResults, wikipediaSearchUrl } from "@/lib/atlas-wikipedia";
import { extractSearchResultAnchors, isVideoSearchResult, plainText } from "@/lib/atlas-engine-parser";

export type EngineSearchStatus = {
  id: string;
  name: string;
  state: "ok" | "empty" | "blocked" | "error" | "unparsed" | "disabled";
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
const MAX_HTML_BYTES = 2_000_000;
const USER_AGENT = "OmniVid-Atlas/1.0 (+https://github.com/RohitRam9701/v0-video-platform-aggregation; metasearch result retrieval)";

// The HTML results page was not parseable, so use Wikipedia's official search API.
async function searchWikipedia(name: string, query: string) {
  const started = Date.now();
  const response = await fetch(wikipediaSearchUrl(query), { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error("Wikipedia returned HTTP " + response.status + ".");
  const articles = parseWikipediaResults(await response.json(), name);
  return { videos: [], articles, status: { id: "wikipedia", name, state: articles.length ? "ok" : "empty", count: articles.length, durationMs: Date.now() - started, httpStatus: response.status } satisfies EngineSearchStatus };
}

async function searchOne(engine: { id: string; name: string; kind?: string; searchUrl: (query: string, countryCode: string) => string }, query: string, country: string) {
  const started = Date.now();
  try {
    if (engine.id === "wikipedia") return await searchWikipedia(engine.name, query);
    // Ask general engines for videos; this is a video-first search.
    const searchUrl = engine.searchUrl(/\bvideos?\b/i.test(query) ? query : query + " video", country);
    const target = new URL(searchUrl);
    const response = await fetch(searchUrl, {
      method: "GET",
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8", "Accept-Language": "en-" + country + ",en;q=0.8" },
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
    const records = extractSearchResultAnchors(html, new URL(response.url || target), engine.id);
    const videos: AtlasVideoResult[] = [];
    const articles: AtlasWebResult[] = [];
    for (const record of records) {
      const domain = sourceDomain(record.url);
      if (isVideoSearchResult(record.url, engine.kind ?? "")) {
        videos.push({ id: record.url, title: record.title, url: record.url, snippet: record.snippet, platform: domain, publishedAt: record.publishedAt, discoveredBy: [engine.name], discoveredVia: ["search-engine"] });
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
    return { videos: [], articles: [], status: { id: engine.id, name: engine.name, state: "error", count: 0, durationMs: Date.now() - started, message: timedOut ? "Request timed out." : message.slice(0, 180) } satisfies EngineSearchStatus };
  }
}

export async function searchRegisteredEngines(query: string, country: string, disabledIds: string[] = []): Promise<EngineSearchResult> {
  // Enabled engines are queried; disabled entries remain visible in the provider ledger.
  const disabled = new Set(disabledIds);
  const engines = SEARCH_ENGINES.filter(engine => !disabled.has(engine.id));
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
  statuses.push(...SEARCH_ENGINES.filter(engine => disabled.has(engine.id)).map(engine => ({ id: engine.id, name: engine.name, state: "disabled" as const, count: 0, durationMs: 0, message: "Turned off in Atlas provider controls." })));
  return { videos, articles, statuses };
}
