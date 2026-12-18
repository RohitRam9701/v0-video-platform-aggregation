"use client";

import useSWR from "swr";
import type { FeedFilter, FeedResponse, ProviderStatus } from "@/lib/aggregator/types";
import { getProfileApiConfig } from "@/lib/profile-store";
import { useOmnvid } from "@/hooks/use-omnvid-state";

async function fetchPost<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const parsed = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(parsed?.error ?? `Request failed (HTTP ${response.status})`);
  }
  return (await response.json()) as T;
}

const SWR_OPTIONS = { revalidateOnFocus: false } as const;

/** Stable fingerprint of a profile's provider API-key config. */
function apiFingerprint(profileId: string): string {
  try {
    const config = getProfileApiConfig(profileId);
    return JSON.stringify({
      k: Object.keys(config.keys).sort(),
      d: [...config.disabledProviders].sort(),
    });
  } catch {
    return "none";
  }
}

interface FeedOptions {
  filter: FeedFilter;
  country: string;
  platform?: string;
}

export function useFeed({ filter, country, platform }: FeedOptions) {
  const { activeProfile } = useOmnvid();
  const profileId = activeProfile.id;

  const key = `/api/feed:${filter}:${country}:${platform ?? ""}:${apiFingerprint(profileId)}`;

  const { data, error, isLoading, isValidating, mutate } = useSWR<FeedResponse, Error>(
    key,
    async () => {
      const config = getProfileApiConfig(profileId);
      return fetchPost<FeedResponse>("/api/feed", {
        filter,
        country,
        platform,
        keys: config.keys,
        disabledProviders: config.disabledProviders,
      });
    },
    { ...SWR_OPTIONS, keepPreviousData: true },
  );

  return {
    data,
    error,
    isLoading,
    isValidating,
    refresh: () => mutate(),
  };
}

export function useSearchFeed(query: string, country: string, platform?: string, enabled = true) {
  const { activeProfile } = useOmnvid();
  const profileId = activeProfile.id;

  const key =
    enabled && query.length >= 2
      ? `/api/search:${query}:${country}:${platform ?? ""}:${apiFingerprint(profileId)}`
      : null;

  const { data, error, isLoading } = useSWR<FeedResponse, Error>(
    key,
    async () => {
      const config = getProfileApiConfig(profileId);
      return fetchPost<FeedResponse>("/api/search", {
        q: query,
        country,
        platform,
        keys: config.keys,
        disabledProviders: config.disabledProviders,
      });
    },
    SWR_OPTIONS,
  );

  return { data, error, isLoading };
}

export function useProviderStatus(mode: "normal" | "adult" = "normal") {
  const { data, error, isLoading } = useSWR<{ providers: ProviderStatus[] }, Error>(
    `/api/status?mode=${mode}`,
    (url: string) => fetch(url).then((r) => r.json()) as Promise<{ providers: ProviderStatus[] }>,
    SWR_OPTIONS,
  );

  return { data, error, isLoading };
}
