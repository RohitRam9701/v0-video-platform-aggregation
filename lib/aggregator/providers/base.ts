import type { CountryCode, CountryConfig } from "@/lib/countries";
import type { FeedFilter, MediaItem } from "../types";
import { ProviderError } from "../http";
import { getEnv } from "../env-override";

export interface Provider {
  /** Matches a platform id in lib/platforms.ts. */
  id: string;
  name: string;
  /** Server environment variables that must be set before the provider runs. */
  requiredEnv: readonly string[];
  /** Optional settings that improve playback/embedding but are not required
   *  for the feed to work (e.g. a Dailymotion Player ID for embeds). */
  optionalEnv?: readonly string[];
  feeds: readonly FeedFilter[];
  countries: "all" | readonly CountryCode[];
  /** True when the API filters results by country, so country feeds are real regional results. */
  countryAware?: boolean;
  /** Account-owned feeds are available regardless of the Browse country filter. */
  countryIndependent?: boolean;
  fetchFeed?: (filter: FeedFilter, country: CountryConfig) => Promise<MediaItem[]>;
  fetchSearch?: (query: string, country: CountryConfig) => Promise<MediaItem[]>;
}

export function supportsCountry(provider: Provider, code: CountryCode): boolean {
  return provider.countries === "all" || provider.countries.includes(code);
}

export function requireEnv(name: string): string {
  const value = getEnv(name);
  if (!value) throw new ProviderError(`${name} is not set`);
  return value;
}

const tokenCache = new Map<string, { token: string; expiresAt: number }>();
const EXPIRY_MARGIN_MS = 60_000;

/** Caches OAuth app tokens until shortly before they expire. */
export async function cachedToken(
  key: string,
  issue: () => Promise<{ token: string; expiresInSeconds: number }>,
): Promise<string> {
  const cached = tokenCache.get(key);
  if (cached && cached.expiresAt > Date.now() + EXPIRY_MARGIN_MS) return cached.token;
  const issued = await issue();
  tokenCache.set(key, {
    token: issued.token,
    expiresAt: Date.now() + issued.expiresInSeconds * 1000,
  });
  return issued.token;
}
