"use client";

import { useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { VideoCard } from "@/components/video-card";
import { useSearch } from "@/hooks/use-videos";

/** Videos for a workspace category, fetched from the official platform APIs via /api/search. */
export function CategoryFeed({ query, label }: { query: string; label: string }) {
  const { videos, loading, error, search } = useSearch();
  useEffect(() => { void search(query); }, [query, search]);
  return (
    <div className="p-4 lg:p-6">
      <h2 className="mb-3 text-lg font-semibold text-foreground">{label}</h2>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-video rounded-xl" />)}</div>
      ) : videos.length === 0 && !error ? (
        <p className="text-sm text-muted-foreground">No results from the connected platforms for this category yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{videos.map((v) => <VideoCard key={`${v.platformId}-${v.id}`} video={v} />)}</div>
      )}
    </div>
  );
}
