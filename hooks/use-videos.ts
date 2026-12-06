"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRegion } from "@/components/region-provider";
import type { FeedKind, ProviderStatus, Video } from "@/lib/providers/types";

interface ApiResponse {
  videos?: Video[];
  providers?: ProviderStatus[];
  region?: { code: string; name: string; flag: string };
}

interface State {
  videos: Video[];
  providers: ProviderStatus[];
  loading: boolean;
  error: string | null;
}

async function load(url: string, signal: AbortSignal): Promise<ApiResponse> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as ApiResponse;
}

function regionParam(selected: string): string {
  return selected === "auto" ? "" : `&region=${encodeURIComponent(selected)}`;
}

export function useFeed(kind: FeedKind, platform?: string, enabled = true) {
  const { selected, reportEffective } = useRegion();
  const [state, setState] = useState<State>({ videos: [], providers: [], loading: enabled, error: null });
  const controllerRef = useRef<AbortController | null>(null);

  const refetch = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const url = `/api/feed?kind=${kind}${platform ? `&platform=${encodeURIComponent(platform)}` : ""}${regionParam(selected)}`;
      const data = await load(url, controller.signal);
      if (data.region) reportEffective(data.region);
      setState({ videos: data.videos ?? [], providers: data.providers ?? [], loading: false, error: null });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : "Failed to load videos" }));
    }
  }, [kind, platform, selected, reportEffective]);

  useEffect(() => {
    if (enabled) void refetch();
    return () => controllerRef.current?.abort();
  }, [enabled, refetch]);

  return { ...state, refetch };
}

export function useSearch() {
  const { selected, reportEffective } = useRegion();
  const [state, setState] = useState<State>({ videos: [], providers: [], loading: false, error: null });
  const controllerRef = useRef<AbortController | null>(null);

  const search = useCallback(
    async (query: string, platform?: string) => {
      const q = query.trim();
      if (!q) return;
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const url = `/api/search?q=${encodeURIComponent(q)}${platform ? `&platform=${encodeURIComponent(platform)}` : ""}${regionParam(selected)}`;
        const data = await load(url, controller.signal);
        if (data.region) reportEffective(data.region);
        setState({ videos: data.videos ?? [], providers: data.providers ?? [], loading: false, error: null });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : "Search failed" }));
      }
    },
    [selected, reportEffective],
  );

  const clear = useCallback(() => {
    controllerRef.current?.abort();
    setState({ videos: [], providers: [], loading: false, error: null });
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { ...state, search, clear };
}

export function useProviderInfo() {
  const [providers, setProviders] = useState<
    { id: string; name: string; enabled: boolean; env: string[]; missingEnv: string[]; docs: string; kinds: string[]; canSearch: boolean; regional: boolean; feedRegions: string[] | null }[]
  >([]);
  useEffect(() => {
    fetch("/api/providers")
      .then((r) => r.json())
      .then((d) => setProviders(d.providers ?? []))
      .catch(() => setProviders([]));
  }, []);
  return providers;
}
