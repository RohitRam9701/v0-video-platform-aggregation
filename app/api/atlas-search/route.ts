import { NextResponse } from "next/server";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { runSearch } from "@/lib/aggregator/aggregate";
import { isHidden } from "@/lib/atlas-safety";
import { searchRegisteredEngines } from "@/lib/atlas-engine-scraper";
import { DEFAULT_COUNTRY, isCountryCode } from "@/lib/countries";
import { mergeVideoResults, mergeWebResults, sourceDomain, type AtlasVideoResult, type AtlasWebResult } from "@/lib/atlas-evidence";

export const runtime = "nodejs";
export const maxDuration = 60;
const MAX_QUERY_LENGTH = 500;

type SearchKeys = Record<string, string | undefined> & { BRAVE_SEARCH_API_KEY?: string; SEARXNG_URL?: string };

function sanitizeKeys(keys?: SearchKeys): Record<string, string> {
  if (!keys) return {};
  return Object.fromEntries(Object.entries(keys).filter(([name, value]) => /^[A-Z][A-Z0-9_]{0,59}$/.test(name) && typeof value === "string" && value.length > 0 && value.length <= 4096)) as Record<string, string>;
}

function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const octets = address.split(".").map(Number);
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19))) return false;
    return true;
  }
  if (version === 6) {
    const normalized = address.toLowerCase();
    if (normalized.startsWith("::ffff:")) return isPublicAddress(normalized.slice(7));
    return (normalized.startsWith("2") || normalized.startsWith("3")) &&
      !normalized.startsWith("2001:db8:") && !normalized.startsWith("2001:10:");
  }
  return false;
}

async function safeSearxUrl(value?: string): Promise<string | null> {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname ||
      url.hostname === "localhost" || url.hostname.endsWith(".local")) return null;
    const records = await lookup(url.hostname, { all: true, verbatim: true });
    if (!records.length || records.some(record => !isPublicAddress(record.address))) return null;
    return url.toString().replace(/\/+$/, "");
  } catch { return null; }
}

async function fetchBrave(query: string, apiKey: string, country: string) {
  const headers = { "X-Subscription-Token": apiKey, Accept: "application/json" };
  const [webResponse, videoResponse] = await Promise.all([
    fetch("https://api.search.brave.com/res/v1/web/search?q=" + encodeURIComponent(query) + "&count=20&country=" + encodeURIComponent(country), { headers, signal: AbortSignal.timeout(15000) }),
    fetch("https://api.search.brave.com/res/v1/videos/search?q=" + encodeURIComponent(query) + "&count=20&country=" + encodeURIComponent(country), { headers, signal: AbortSignal.timeout(15000) }),
  ]);
  if (!webResponse.ok && !videoResponse.ok) throw new Error("Brave Search returned HTTP " + webResponse.status + ".");
  const web = webResponse.ok ? await webResponse.json() : {};
  const videos = videoResponse.ok ? await videoResponse.json() : {};
  const articles: AtlasWebResult[] = (web.web?.results ?? []).map((item: any) => ({
    id: item.url, title: item.title ?? "Untitled result", url: item.url,
    snippet: item.description ?? "", domain: sourceDomain(item.url),
    publishedAt: item.page_age ?? item.page_fetched,
    resultType: item.subtype === "article" || item.article ? "article" : "website",
    discoveredBy: ["Brave Search"], originalSource: sourceDomain(item.url),
  }));
  const videoItems: AtlasVideoResult[] = (videos.results ?? []).map((item: any) => ({
    id: item.url, title: item.title ?? "Untitled video", url: item.url,
    snippet: item.description ?? "", thumbnail: item.thumbnail?.src ?? item.thumbnail,
    creator: item.author ?? item.publisher, platform: sourceDomain(item.url),
    durationSeconds: typeof item.duration === "number" ? item.duration : undefined,
    publishedAt: item.page_age ?? item.page_fetched,
    discoveredBy: ["Brave Video Search"], discoveredVia: ["search-engine"],
  }));
  return { articles, videos: videoItems, statuses: [
    { id: "brave-api-web", name: "Brave Search API (Web)", state: webResponse.ok ? (articles.length ? "ok" : "empty") : "error", count: articles.length, message: webResponse.ok ? undefined : "HTTP " + webResponse.status },
    { id: "brave-api-video", name: "Brave Search API (Video)", state: videoResponse.ok ? (videoItems.length ? "ok" : "empty") : "error", count: videoItems.length, message: videoResponse.ok ? undefined : "HTTP " + videoResponse.status },
  ] };
}

const SEARX_PAGES = 5;
const SEARX_ENGINE_ID = /^[a-z0-9_-]{1,60}$/i;

type SearxVideoOutcome = {
  videos: AtlasVideoResult[];
  articles: AtlasWebResult[];
  engineNames: string[];
  statuses: Array<{ id: string; name: string; state: "ok" | "empty" | "error" | "disabled"; count: number; durationMs: number; message?: string }>;
};

async function fetchSearxPage(query: string, baseUrl: string, page: number, engine?: string) {
  const params = new URLSearchParams({ format: "json", categories: "videos", pageno: String(page), q: engine ? "!" + engine + " " + query : query });
  const response = await fetch(baseUrl + "/search?" + params.toString(), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("SearXNG returned HTTP " + response.status + ".");
  return await response.json() as { results?: any[]; unresponsive_engines?: Array<[string, string]> };
}

function mapSearxVideo(item: any): AtlasVideoResult | null {
  if (!item || !item.url || !/^https?:\/\//i.test(item.url)) return null;
  return {
    id: item.url, title: item.title ?? "Untitled video", url: item.url,
    snippet: item.content ?? "", thumbnail: item.thumbnail ?? undefined,
    creator: item.author ?? undefined, platform: sourceDomain(item.url),
    durationSeconds: typeof item.length === "number" ? item.length : undefined,
    publishedAt: item.publishedDate ?? undefined,
    discoveredBy: ["SearXNG", ...(Array.isArray(item.engines) ? item.engines.map((engine: string) => "SearXNG · " + engine) : [])],
    discoveredVia: ["search-engine"],
  };
}

async function fetchSearx(query: string, baseUrl: string, configuredEngines: string[] | null = null, disabledEngines: string[] = []): Promise<SearxVideoOutcome> {
  const disabled = new Set(disabledEngines);
  const selected = (configuredEngines ?? []).filter(name => SEARX_ENGINE_ID.test(name) && !disabled.has("searxng-engine-" + name));
  const started = Date.now();

  // First run: let the instance execute its own configured Videos category.
  // Later runs: issue one SearXNG bang query per engine discovered from that
  // instance's own video results. This avoids relying on the deprecated
  // engines request parameter and keeps every request in categories=videos.
  if (configuredEngines === null) {
    const pages = await Promise.allSettled(Array.from({ length: SEARX_PAGES }, (_, index) => fetchSearxPage(query, baseUrl, index + 1)));
    if (pages[0].status === "rejected") throw pages[0].reason;
    const fulfilled = pages.filter((page): page is PromiseFulfilledResult<Awaited<ReturnType<typeof fetchSearxPage>>> => page.status === "fulfilled");
    const results = fulfilled.flatMap(page => page.value.results ?? []);
    const counts = new Map<string, number>();
    for (const item of results) {
      for (const name of Array.isArray(item.engines) ? item.engines : []) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const engineNames = [...counts.keys()].filter(name => SEARX_ENGINE_ID.test(name)).sort();
    const statuses = engineNames.map(name => ({ id: "searxng-engine-" + name, name: "SearXNG · " + name, state: "ok" as const, count: counts.get(name) ?? 0, durationMs: Date.now() - started }));
    for (const page of fulfilled) for (const [name, reason] of page.value.unresponsive_engines ?? []) {
      if (!SEARX_ENGINE_ID.test(name)) continue;
      const id = "searxng-engine-" + name;
      if (!statuses.some(status => status.id === id)) statuses.push({ id, name: "SearXNG · " + name, state: "error", count: 0, durationMs: Date.now() - started, message: String(reason).slice(0, 180) });
    }
    return { videos: results.map(mapSearxVideo).filter((item): item is AtlasVideoResult => Boolean(item)), articles: [], engineNames, statuses };
  }

  if (!selected.length) {
    return {
      videos: [], articles: [], engineNames: configuredEngines ?? [],
      statuses: (configuredEngines ?? []).map(name => ({ id: "searxng-engine-" + name, name: "SearXNG · " + name, state: "disabled" as const, count: 0, durationMs: 0, message: "Turned off in Atlas video-engine controls." })),
    };
  }

  const outcomes = await Promise.all(selected.map(async name => {
    const engineStarted = Date.now();
    try {
      const page = await fetchSearxPage(query, baseUrl, 1, name);
      const videos = (page.results ?? []).map(mapSearxVideo).filter((item): item is AtlasVideoResult => Boolean(item));
      const unresponsive = (page.unresponsive_engines ?? []).find(entry => entry[0] === name);
      return {
        name, videos,
        status: { id: "searxng-engine-" + name, name: "SearXNG · " + name, state: unresponsive ? "error" as const : videos.length ? "ok" as const : "empty" as const, count: videos.length, durationMs: Date.now() - engineStarted, message: unresponsive ? String(unresponsive[1]).slice(0, 180) : undefined },
      };
    } catch (error) {
      return { name, videos: [], status: { id: "searxng-engine-" + name, name: "SearXNG · " + name, state: "error" as const, count: 0, durationMs: Date.now() - engineStarted, message: error instanceof Error ? error.message.slice(0, 180) : "Request failed" } };
    }
  }));
  return { videos: outcomes.flatMap(outcome => outcome.videos), articles: [], engineNames: configuredEngines ?? [], statuses: outcomes.map(outcome => outcome.status) };
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const body = await request.json() as { q?: string; country?: string; keys?: SearchKeys; disabledProviders?: string[]; disabledEngines?: string[]; constraints?: string; mode?: string; searxngVideoEngines?: string[] };
    const primaryQuery = (body.q ?? "").trim();
    const query = [primaryQuery, body.constraints?.trim() ? "Additional constraints: " + body.constraints.trim().slice(0, 1200) : ""].filter(Boolean).join("\n\n");
    const country = body.country ?? DEFAULT_COUNTRY;
    if (primaryQuery.length < 2 || primaryQuery.length > MAX_QUERY_LENGTH)
      return NextResponse.json({ error: "Search query must contain 2 to 500 characters." }, { status: 400 });
    // Strict unless the unrestricted workspace explicitly asks otherwise.
    const unrestricted = body.mode === "unrestricted";
    if (isHidden(query, unrestricted)) return NextResponse.json({ error: "Atlas does not run this search." }, { status: 400 });
    if (!isCountryCode(country)) return NextResponse.json({ error: "Unknown country." }, { status: 400 });

    const keys = sanitizeKeys(body.keys);
    const disabledProviders = (body.disabledProviders ?? []).filter(id => /^[a-z0-9-]{1,40}$/.test(id));
    const videoPromise = runSearch(query, country, undefined, { envOverrides: keys, disabledProviders });
    const disabledEngines = (body.disabledEngines ?? []).filter(id => /^[a-z0-9-]{1,60}$/.test(id));
    const searxngVideoEngines = Array.isArray(body.searxngVideoEngines) ? body.searxngVideoEngines.filter(name => SEARX_ENGINE_ID.test(name)).slice(0, 80) : null;
    const directoryPromise = searchRegisteredEngines(query, country, disabledEngines);
    const braveKey = (keys.BRAVE_SEARCH_API_KEY ?? "").trim();
    const configuredSearxUrl = (keys.SEARXNG_URL ?? "").trim();
    const searxUrl = await safeSearxUrl(configuredSearxUrl);
    const webTasks: Promise<any>[] = [];
    if (disabledEngines.includes("brave")) webTasks.push(Promise.resolve({ provider: "brave", unavailable: "Turned off in Atlas provider controls" }));
    else if (braveKey) webTasks.push(fetchBrave(query, braveKey, country).then(value => ({ provider: "brave", value })).catch(error => ({ provider: "brave", error: error instanceof Error ? error.message : "Request failed" })));
    else webTasks.push(Promise.resolve({ provider: "brave", unavailable: "API key not configured" }));
    if (disabledEngines.includes("searxng")) webTasks.push(Promise.resolve({ provider: "searxng", unavailable: "Turned off in Atlas provider controls" }));
    else if (searxUrl) webTasks.push(fetchSearx(query, searxUrl, searxngVideoEngines, disabledEngines).then(value => ({ provider: "searxng", value })).catch(error => ({ provider: "searxng", error: error instanceof Error ? error.message : "Request failed" })));
    else if (configuredSearxUrl) webTasks.push(Promise.resolve({ provider: "searxng", error: "SearXNG must use HTTPS and resolve only to public IP addresses." }));
    else webTasks.push(Promise.resolve({ provider: "searxng", unavailable: "SearXNG endpoint not configured" }));

    const [videoData, webOutcomes, directoryData] = await Promise.all([videoPromise, Promise.all(webTasks), directoryPromise]);
    const providerNames = new Map(videoData.sources.map(source => [source.platformId, source.name]));
    const videos: AtlasVideoResult[] = videoData.items.map(item => ({
      id: item.id, title: item.title, url: item.url, snippet: item.description ?? "",
      thumbnail: item.thumbnail, creator: item.creator, platform: item.platformId,
      views: item.views, likes: item.likes, durationSeconds: item.durationSeconds, publishedAt: item.publishedAt,
      discoveredBy: ["OmniVid " + (providerNames.get(item.platformId) ?? item.platformId)], discoveredVia: ["video-provider"],
    }));
    const articles: AtlasWebResult[] = [];
    const webStatuses: any[] = [];
    for (const outcome of webOutcomes) {
      if (outcome.provider === "brave" && outcome.value) {
        articles.push(...outcome.value.articles);
        videos.push(...outcome.value.videos);
        webStatuses.push(...outcome.value.statuses);
      } else if (outcome.value) {
        articles.push(...outcome.value.articles);
        videos.push(...outcome.value.videos);
        webStatuses.push({ id: "searxng-configured", name: "SearXNG Videos category", state: outcome.value.videos.length ? "ok" : "empty", count: outcome.value.videos.length });
        webStatuses.push(...outcome.value.statuses);
      } else {
        webStatuses.push({ id: outcome.provider, name: outcome.provider === "brave" ? "Brave Search API" : "Configured SearXNG instance", state: outcome.error ? "error" : outcome.unavailable?.startsWith("Turned off") ? "disabled" : "no-key", count: 0, message: outcome.error ?? outcome.unavailable });
      }
    }
    videos.push(...directoryData.videos);
    articles.push(...directoryData.articles);
    const allowed = (item: { title: string; snippet: string; url: string }) => !isHidden(item.title + " " + item.snippet + " " + item.url, unrestricted);
    const mergedVideos = mergeVideoResults(videos.filter(allowed));
    const mergedArticles = mergeWebResults(articles.filter(allowed));
    return NextResponse.json({
      query, country, videos: mergedVideos, articles: mergedArticles,
      searxngVideoEngines: webOutcomes.find(outcome => outcome.provider === "searxng" && outcome.value)?.value.engineNames ?? searxngVideoEngines,
      sources: [...videoData.sources, ...directoryData.statuses, ...webStatuses],
      coverage: {
        videoProvidersAttempted: videoData.sources.filter(source => !["no-key", "unsupported"].includes(source.state)).length,
        videoProvidersConfigured: videoData.sources.filter(source => source.state !== "no-key").length,
        webProvidersAttempted: webStatuses.filter(source => !["no-key", "unsupported"].includes(source.state)).length,
        webProvidersConfigured: webStatuses.filter(source => source.state !== "no-key").length,
        directoryEnginesAttempted: directoryData.statuses.filter(source => source.state !== "disabled").length,
        directoryEnginesReturnedResults: directoryData.statuses.filter(source => source.state === "ok").length,
        directoryEnginesBlocked: directoryData.statuses.filter(source => source.state === "blocked").length,
        directoryEnginesUnparsed: directoryData.statuses.filter(source => source.state === "unparsed").length,
        directoryEnginesEmpty: directoryData.statuses.filter(source => source.state === "empty").length,
        directoryEnginesErrors: directoryData.statuses.filter(source => source.state === "error").length,
      },
      fetchedAt: new Date().toISOString(),
      searchDurationMs: Date.now() - startedAt,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Atlas search failed." }, { status: 502 });
  }
}
