import { archive } from "./archive";
import { dailymotion } from "./dailymotion";
import { niconico } from "./niconico";
import { peertube } from "./peertube";
import { rutube } from "./rutube";
import { twitch } from "./twitch";
import { vimeo } from "./vimeo";
import { youtube } from "./youtube";
import { DEFAULT_REGION_CODE, REGION_COOKIE, getRegion, regionOrDefault, type Region } from "./regions";
import type { FeedKind, Provider, ProviderContext, ProviderStatus, Video } from "./types";

export * from "./types";

/** Order matters: earlier providers appear first when the feed is interleaved. */
export const PROVIDERS: Provider[] = [youtube, dailymotion, twitch, peertube, vimeo, archive, niconico, rutube];

export function isEnabled(p: Provider): boolean {
  return p.env.every((name) => Boolean(process.env[name]));
}

export function providerInfo() {
  return PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    enabled: isEnabled(p),
    env: p.env,
    missingEnv: p.env.filter((n) => !process.env[n]),
    docs: p.docs,
    kinds: p.kinds,
    canSearch: p.canSearch,
    regional: p.regional,
    feedRegions: p.feedRegions ?? null,
  }));
}

// ---------------------------------------------------------------------------
// Region detection: ?region= > cookie > Vercel geo header > default (India)
// ---------------------------------------------------------------------------

export type RegionSource = "query" | "cookie" | "geo" | "default";

export function resolveRegion(request: Request): { region: Region; source: RegionSource } {
  const url = new URL(request.url);
  const fromQuery = getRegion(url.searchParams.get("region"));
  if (fromQuery) return { region: fromQuery, source: "query" };

  const cookie = request.headers.get("cookie") ?? "";
  const match = new RegExp(`(?:^|;\\s*)${REGION_COOKIE}=([^;]+)`).exec(cookie);
  const fromCookie = getRegion(match?.[1]);
  if (fromCookie) return { region: fromCookie, source: "cookie" };

  const fromGeo = getRegion(request.headers.get("x-vercel-ip-country"));
  if (fromGeo) return { region: fromGeo, source: "geo" };

  return { region: regionOrDefault(DEFAULT_REGION_CODE), source: "default" };
}

// ---------------------------------------------------------------------------
// Aggregation
// ---------------------------------------------------------------------------

export interface AggregateResult {
  videos: Video[];
  providers: ProviderStatus[];
}

function interleave(lists: Video[][]): Video[] {
  const out: Video[] = [];
  const max = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < max; i++) {
    for (const l of lists) if (i < l.length) out.push(l[i]);
  }
  return out;
}

function dedupe(videos: Video[]): Video[] {
  const seen = new Set<string>();
  return videos.filter((v) => {
    const k = `${v.platformId}:${v.id}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

async function settle(
  tasks: { provider: Provider; run: () => Promise<Video[]> }[],
): Promise<{ lists: { provider: Provider; videos: Video[] }[]; statuses: ProviderStatus[] }> {
  const results = await Promise.allSettled(tasks.map((t) => t.run()));
  const lists: { provider: Provider; videos: Video[] }[] = [];
  const statuses: ProviderStatus[] = [];
  results.forEach((r, i) => {
    const provider = tasks[i].provider;
    if (r.status === "fulfilled") {
      lists.push({ provider, videos: r.value });
      statuses.push({ id: provider.id, ok: true, count: r.value.length });
    } else {
      const msg = r.reason instanceof Error ? r.reason.message : "Request failed";
      statuses.push({ id: provider.id, ok: false, count: 0, error: msg });
    }
  });
  return { lists, statuses };
}

function sortBy(kind: FeedKind, videos: Video[]): Video[] {
  if (kind === "popular" || kind === "live") return [...videos].sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0));
  if (kind === "latest") return [...videos].sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));
  return videos;
}

export async function aggregateFeed(
  kind: FeedKind,
  ctx: ProviderContext,
  opts: { platform?: string; limit?: number } = {},
): Promise<AggregateResult> {
  const candidates = PROVIDERS.filter((p) => {
    if (opts.platform) return p.id === opts.platform || (opts.platform === "youtube-shorts" && p.id === "youtube");
    return p.kinds.includes(kind) && (!p.feedRegions || p.feedRegions.includes(ctx.region.code));
  });

  const tasks = candidates
    .filter((p) => p.feed && p.kinds.includes(kind))
    .map((provider) => ({
      provider,
      run: async () => {
        if (!isEnabled(provider)) {
          throw new Error(`Not configured (set ${provider.env.join(", ")})`);
        }
        return (provider.feed as NonNullable<Provider["feed"]>)(kind, ctx);
      },
    }));

  const { lists, statuses } = await settle(tasks);
  const prepared = lists.map(({ provider, videos }) =>
    !opts.platform && !provider.regional ? videos.slice(0, provider.cap ?? 6) : videos,
  );
  let videos = dedupe(kind === "popular" || kind === "latest" || kind === "live" ? prepared.flat() : interleave(prepared));
  videos = sortBy(kind, videos);
  return { videos: videos.slice(0, opts.limit ?? 60), providers: statuses };
}

export async function aggregateSearch(
  query: string,
  ctx: ProviderContext,
  opts: { platform?: string } = {},
): Promise<AggregateResult> {
  const candidates = PROVIDERS.filter(
    (p) =>
      p.canSearch &&
      p.search &&
      (opts.platform ? p.id === opts.platform : !p.feedRegions || p.feedRegions.includes(ctx.region.code)),
  );
  const tasks = candidates.map((provider) => ({
    provider,
    run: async () => {
      if (!isEnabled(provider)) throw new Error(`Not configured (set ${provider.env.join(", ")})`);
      return (provider.search as NonNullable<Provider["search"]>)(query, ctx);
    },
  }));
  const { lists, statuses } = await settle(tasks);
  // Keep the order of the providers; cap non-regional/global ones so one catalogue can't swamp results.
  const prepared = lists.map(({ provider, videos }) => (provider.regional ? videos : videos.slice(0, 10)));
  return { videos: dedupe(interleave(prepared)).slice(0, 80), providers: statuses };
}
