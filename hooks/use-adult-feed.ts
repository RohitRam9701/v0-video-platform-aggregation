"use client";

import useSWR from "swr";
import type { FeedFilter, FeedResponse } from "@/lib/aggregator/types";

const SWR_OPTIONS = { revalidateOnFocus: false } as const;

/**
 * Hooks for Unrestricted Mode. These use a dedicated route that combines
 * normal providers with additional sources without changing Normal Mode.
 */

export function useAdultFeed(filter: FeedFilter, category?: string, country = "US", enabled = true) {
  const key = enabled ? `/api/adult/feed:${filter}:${category ?? "all"}:${country}` : null;
  const { data, error, isLoading, isValidating, mutate } = useSWR<FeedResponse, Error>(
    key,
    async () => {
      const params = new URLSearchParams({ filter, country });
      return fetch(`/api/adult/feed?${params.toString()}`).then((r) => {
        if (!r.ok) throw new Error(`Adult feed failed (HTTP ${r.status})`);
        return r.json() as Promise<FeedResponse>;
      });
    },
    { ...SWR_OPTIONS, keepPreviousData: true },
  );

  return { data, error, isLoading, isValidating, refresh: () => mutate() };
}

export function useAdultSearch(query: string, enabled = true, country = "US") {
  const key = enabled && query.length >= 2 ? `/api/adult/search:${query}:${country}` : null;
  const { data, error, isLoading } = useSWR<FeedResponse, Error>(
    key,
    async () => {
      const params = new URLSearchParams({ q: query, country });
      return fetch(`/api/adult/search?${params.toString()}`).then((r) => {
        if (!r.ok) throw new Error(`Adult search failed (HTTP ${r.status})`);
        return r.json() as Promise<FeedResponse>;
      });
    },
    SWR_OPTIONS,
  );

  return { data, error, isLoading };
}
