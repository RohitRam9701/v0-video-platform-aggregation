"use client";

/**
 * Recommended for you tab — a dedicated view of the profile's recommended
 * videos, built from the trending feed and the profile's followed creators.
 * Shares the same recommendation engine as the Browse view, but presented
 * as a full standalone tab.
 */

import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useFeed } from "@/hooks/use-feed";
import { listFollowed, recommendations } from "@/lib/library";
import { StaticFeedGrid } from "@/components/feed-grid";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import type { MediaItem } from "@/lib/aggregator/types";

export function RecommendedTab() {
  const { activeProfile, country } = useOmnvid();
  const { data, isLoading, error } = useFeed({ filter: "trending", country });

  const followed = useMemo(() => listFollowed(activeProfile.id), [activeProfile.id]);
  const recommended = useMemo<MediaItem[]>(
    () => recommendations(activeProfile.id, data?.items ?? [], followed),
    [activeProfile.id, data?.items, followed],
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
          <Sparkles className="size-4" />
        </span>
        <div className="flex flex-col">
          <h2 className="text-lg font-semibold text-foreground">Recommended for you</h2>
          <p className="text-xs text-muted-foreground">
            Personal picks for {activeProfile.name} based on what you watch and follow.
          </p>
        </div>
      </div>

      {isLoading && !data ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading recommendations…</p>
      ) : error ? (
        <p className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
          Feed error: {error.message}
        </p>
      ) : recommended.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-10 text-center">
          <Sparkles className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">No recommendations yet</p>
          <p className="max-w-md text-xs text-muted-foreground">
            Recommendations appear once the feed has loaded and you have watched or followed
            some videos.
          </p>
        </div>
      ) : (
        <StaticFeedGrid
          items={recommended}
          actions={(item) => (
            <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
          )}
        />
      )}
    </div>
  );
}
