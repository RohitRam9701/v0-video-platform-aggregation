"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { Video } from "@/lib/video-api";

interface UseVideosOptions {
  /** Initial filter to apply (e.g. "trending") */
  filter?: string;
  /** Whether to fetch immediately on mount */
  enabled?: boolean;
}

interface UseVideosResult {
  videos: Video[];
  loading: boolean;
  error: string | null;
  /** Whether data came from fallback/mock */
  isFallback: boolean;
  /** Refetch with an optional new filter */
  refetch: (filter?: string) => void;
}

export function useVideos(options: UseVideosOptions = {}): UseVideosResult {
  const { filter = "trending", enabled = true } = options;
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const fetchVideos = useCallback(
    async (currentFilter?: string) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const res = await fetch(
          `/api/videos?filter=${encodeURIComponent(currentFilter ?? filter)}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setVideos(data.videos ?? []);
        setIsFallback(data.source === "fallback");
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to fetch videos");
      } finally {
        setLoading(false);
      }
    },
    [filter],
  );

  useEffect(() => {
    if (enabled) fetchVideos();
    return () => controllerRef.current?.abort();
  }, [enabled, fetchVideos]);

  return { videos, loading, error, isFallback, refetch: fetchVideos };
}

// ---------------------------------------------------------------------------
// Search hook
// ---------------------------------------------------------------------------

interface UseSearchResult {
  results: Video[];
  loading: boolean;
  error: string | null;
  search: (query: string) => void;
  clear: () => void;
}

export function useSearch(): UseSearchResult {
  const [results, setResults] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const search = useCallback(async (query: string) => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(query)}`,
        { signal: controller.signal },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setResults(data.videos ?? []);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const clear = useCallback(() => {
    controllerRef.current?.abort();
    setResults([]);
    setError(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  return { results, loading, error, search, clear };
}
