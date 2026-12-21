import { GLOBAL_CODE, getCountry, type CountryCode, type CountryConfig } from "@/lib/countries";
import { ProviderError } from "./http";
import { runWithEnv, hasEnv } from "./env-override";
import { PROVIDERS } from "./providers/index";
import { ADULT_PROVIDERS } from "./adult-providers";
import { supportsCountry, type Provider } from "./providers/base";
import { rankSearchResults } from "./search";
import type {
  FeedFilter,
  FeedResponse,
  MediaItem,
  ProviderStatus,
  SourceState,
  SourceStatus,
} from "./types";

const PER_SOURCE_LIMIT = 40;
const SEARCH_PER_SOURCE_LIMIT = 60;
const RESULT_LIMIT = 200;

type Ordering = "interleave" | "latest" | "popular";

const ORDERING: Record<FeedFilter, Ordering> = {
  trending: "interleave",
  shorts: "interleave",
  live: "interleave",
  latest: "latest",
  popular: "popular",
};

interface SourceOutcome {
  status: SourceStatus;
  items: MediaItem[];
}

function describeError(error: unknown): string {
  if (error instanceof ProviderError) return error.message;
  if (error instanceof Error && error.name === "TimeoutError") return "Timed out";
  if (error instanceof TypeError) return "Network error";
  return "Request failed";
}

/** A country feed only runs on APIs that filter by country or list that country explicitly. */
function coversCountry(provider: Provider, country: CountryConfig): boolean {
  if (country.code === GLOBAL_CODE) return supportsCountry(provider, GLOBAL_CODE);
  if (provider.countryIndependent) return true;
  if (provider.countryAware) return true;
  return provider.countries !== "all" && provider.countries.includes(country.code);
}

function unavailableMessage(country: CountryConfig): string {
  return country.code === GLOBAL_CODE ? "Not available globally" : `Global only. No ${country.name} filter.`;
}

/** Runs one provider and converts every outcome, including skips, into an honest status. */
async function runSource(
  provider: Provider,
  country: CountryConfig,
  execute: () => Promise<MediaItem[]>,
  limit: number = PER_SOURCE_LIMIT,
): Promise<SourceOutcome> {
  const base = { platformId: provider.id, name: provider.name };

  if (!coversCountry(provider, country)) {
    return {
      items: [],
      status: { ...base, state: "unsupported", count: 0, message: unavailableMessage(country) },
    };
  }

  const missing = provider.requiredEnv.filter((name) => !hasEnv(name));
  if (missing.length > 0) {
    return {
      items: [],
      status: { ...base, state: "no-key", count: 0, message: `Add ${missing.join(" and ")} to enable` },
    };
  }

  try {
    const items = (await execute()).slice(0, limit);
    const state: SourceState = items.length > 0 ? "ok" : "empty";
    return { items, status: { ...base, state, count: items.length } };
  } catch (error) {
    return {
      items: [],
      status: { ...base, state: "error", count: 0, message: describeError(error) },
    };
  }
}

function interleave(lists: MediaItem[][]): MediaItem[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  const merged: MediaItem[] = [];
  for (let index = 0; index < longest; index++) {
    for (const list of lists) {
      if (index < list.length) merged.push(list[index]);
    }
  }
  return merged;
}

function publishedTime(item: MediaItem): number {
  return Date.parse(item.publishedAt ?? "") || 0;
}

function audience(item: MediaItem): number {
  return item.views ?? item.likes ?? 0;
}

function mergeItems(lists: MediaItem[][], ordering: Ordering): MediaItem[] {
  let combined: MediaItem[];
  if (ordering === "interleave") {
    combined = interleave(lists);
  } else if (ordering === "latest") {
    combined = lists.flat().sort((a, b) => publishedTime(b) - publishedTime(a));
  } else {
    combined = lists.flat().sort((a, b) => audience(b) - audience(a));
  }
  const unique = new Map(combined.map((item) => [item.id, item] as const));
  return [...unique.values()].slice(0, RESULT_LIMIT);
}

export async function runFeed(
  filter: FeedFilter,
  countryCode: CountryCode,
  platformId?: string,
  options?: {
    envOverrides?: Record<string, string>;
    /** Provider ids to EXCLUDE (deny-list). Empty/undefined = all on. */
    disabledProviders?: string[];
    /** Provider list to run. Defaults to the global PROVIDERS (normal app).
     *  The Unrestricted routes pass both PROVIDERS and ADULT_PROVIDERS. */
    providers?: readonly Provider[];
  },
): Promise<FeedResponse> {
  const country = getCountry(countryCode);
  const disabled = options?.disabledProviders;
  const providerSet = options?.providers ?? PROVIDERS;
  const providers = providerSet.filter(
    (provider) =>
      provider.feeds.includes(filter) &&
      (!disabled || !disabled.includes(provider.id)) &&
      (!platformId || provider.id === platformId),
  );

  const outcomes = await runWithEnv(options?.envOverrides ?? {}, () =>
    Promise.all(
      providers.map((provider) =>
        runSource(provider, country, () => provider.fetchFeed?.(filter, country) ?? Promise.resolve([])),
      ),
    ),
  );

  return {
    items: mergeItems(outcomes.map((outcome) => outcome.items), ORDERING[filter]),
    sources: outcomes.map((outcome) => outcome.status),
    country: country.code,
    filter,
    fetchedAt: new Date().toISOString(),
  };
}

export async function runSearch(
  query: string,
  countryCode: CountryCode,
  platformId?: string,
  options?: {
    envOverrides?: Record<string, string>;
    /** Provider ids to EXCLUDE (deny-list). Empty/undefined = all on. */
    disabledProviders?: string[];
    /** Provider list to run. Defaults to the global PROVIDERS (normal app).
     *  The Unrestricted routes pass both provider lists. */
    providers?: readonly Provider[];
  },
): Promise<FeedResponse> {
  const country = getCountry(countryCode);
  const disabled = options?.disabledProviders;
  const providerSet = options?.providers ?? PROVIDERS;
  const providers = providerSet.filter(
    (provider) =>
      provider.fetchSearch !== undefined &&
      (!disabled || !disabled.includes(provider.id)) &&
      (!platformId || provider.id === platformId),
  );

  const outcomes = await runWithEnv(options?.envOverrides ?? {}, () =>
    Promise.all(
      providers.map((provider) =>
        runSource(
          provider,
          country,
          () => provider.fetchSearch?.(query, country) ?? Promise.resolve([]),
          SEARCH_PER_SOURCE_LIMIT,
        ),
      ),
    ),
  );

  // Merge + de-duplicate first, then rank by how well each video's metadata
  // matches the query — the same way YouTube orders search results.
  const merged = mergeItems(outcomes.map((outcome) => outcome.items), "interleave");

  return {
    items: rankSearchResults(merged, query),
    sources: outcomes.map((outcome) => outcome.status),
    country: country.code,
    filter: "search",
    query,
    fetchedAt: new Date().toISOString(),
  };
}

/** Reports configuration only. Key values are checked for presence and never returned.
 *  Pass `adult: true` to report the Adult Mode provider list (adult sites) instead
 *  of the normal video-platform providers. */
export function listProviderStatus(unrestricted = false): ProviderStatus[] {
  const providerSet = unrestricted ? [...PROVIDERS, ...ADULT_PROVIDERS] : PROVIDERS;
  return providerSet.map((provider) => ({
    id: provider.id,
    name: provider.name,
    requiredEnv: [...provider.requiredEnv],
    optionalEnv: [...(provider.optionalEnv ?? [])],
    configured: provider.requiredEnv.every((name) => Boolean(process.env[name])),
    feeds: [...provider.feeds],
    search: provider.fetchSearch !== undefined,
    countries: provider.countries === "all" ? "all" : [...provider.countries],
  }));
}
