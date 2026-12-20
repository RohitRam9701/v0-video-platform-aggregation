"use client";

import useSWR from "swr";
import type { FeedFilter, FeedResponse } from "@/lib/aggregator/types";
import { getProfileApiConfig } from "@/lib/profile-store";
import { useOmnvid } from "@/hooks/use-omnvid-state";

const SWR_OPTIONS = { revalidateOnFocus: false } as const;

async function fetchAdultPost<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) { const parsed = await response.json().catch(() => null) as { error?: string } | null; throw new Error(parsed?.error ?? "Unrestricted request failed"); }
  return response.json() as Promise<T>;
}
function adultApiFingerprint(profileId: string): string {
  try {
    const config = getProfileApiConfig(profileId);
    const input = JSON.stringify({ keys: Object.entries(config.keys).sort(([a], [b]) => a.localeCompare(b)), disabled: [...config.disabledProviders].sort() });
    let hash = 2166136261;
    for (let index = 0; index < input.length; index++) hash = Math.imul(hash ^ input.charCodeAt(index), 16777619);
    return (hash >>> 0).toString(36);
  } catch { return "none"; }
}

/**
 * Hooks for Unrestricted Mode. These use a dedicated route that combines
 * normal providers with additional sources without changing Normal Mode.
 */

export function useAdultFeed(filter: FeedFilter, category?: string, country = "US", enabled = true) {
  const { activeProfile } = useOmnvid();
  const profileId = activeProfile.id;
  const key = enabled ? `/api/adult/feed:${filter}:${category ?? "all"}:${country}:${adultApiFingerprint(profileId)}` : null;
  const { data, error, isLoading, isValidating, mutate } = useSWR<FeedResponse, Error>(
    key,
    async () => {
      const config = getProfileApiConfig(profileId);
      return fetchAdultPost<FeedResponse>("/api/adult/feed", { filter, country, keys: config.keys, disabledProviders: config.disabledProviders });
    },
    { ...SWR_OPTIONS, keepPreviousData: true },
  );

  return { data, error, isLoading, isValidating, refresh: () => mutate() };
}

export function useAdultSearch(query: string, enabled = true, country = "US") {
  const { activeProfile } = useOmnvid();
  const profileId = activeProfile.id;
  const key = enabled && query.length >= 2 ? `/api/adult/search:${query}:${country}:${adultApiFingerprint(profileId)}` : null;
  const { data, error, isLoading } = useSWR<FeedResponse, Error>(
    key,
    async () => {
      const config = getProfileApiConfig(profileId);
      return fetchAdultPost<FeedResponse>("/api/adult/search", { q: query, country, keys: config.keys, disabledProviders: config.disabledProviders });
    },
    SWR_OPTIONS,
  );

  return { data, error, isLoading };
}
