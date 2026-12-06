"use client";

import useSWR from "swr";
import type { FeedFilter, FeedResponse, ProviderStatus } from "@/lib/aggregator/types";

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (HTTP ${response.status})`);
  }
  return (await response.json()) as T;
}

const SWR_OPTIONS = { revalidateOnFocus: false } as const;

interface FeedOptions {
  filter: FeedFilter;
  country: string;
  platform?: string;
}

export function useFeed({ filter, country, platform }: FeedOptions) {
  const params = new URLSearchParams({ filter, country });
  if (platform) params.set("platform", platform);

  const { data, error, isLoading, isValidating, mutate } = useSWR<FeedResponse, Error>(
    `/api/feed?${params.toString()}`,
    (url: string) => fetchJson<FeedResponse>(url),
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

export function useSearchFeed(query: string, country: string) {
  const key =
    query.length >= 2 ? `/api/search?${new URLSearchParams({ q: query, country }).toString()}` : null;

  const { data, error, isLoading } = useSWR<FeedResponse, Error>(
    key,
    (url: string) => fetchJson<FeedResponse>(url),
    SWR_OPTIONS,
  );

  return { data, error, isLoading };
}

export function useProviderStatus() {
  const { data, error, isLoading } = useSWR<{ providers: ProviderStatus[] }, Error>(
    "/api/status",
    (url: string) => fetchJson<{ providers: ProviderStatus[] }>(url),
    SWR_OPTIONS,
  );

  return { data, error, isLoading };
}
