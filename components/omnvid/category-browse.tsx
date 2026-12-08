"use client";

/**
 * Category browse view — the unified way to browse OmniVid.
 *
 * Replaces the former workspace dashboard. It combines the browse-by-subject
 * category navigation (the category rail IS the workspace) with the video
 * feed. Selecting a category sets the browse context; the feed shows the
 * aggregated platform videos with a category/topic context label. Custom
 * sections (saved videos + custom URLs) are shown below the feed.
 */

import { useMemo, useState } from "react";
import {
  Clock,
  Flame,
  Plus,
  Sparkles,
  TrendingUp,
  Bot,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useFeed } from "@/hooks/use-feed";
import {
  listSaved,
  recommendations,
  listFollowed,
} from "@/lib/library";
import { platformById } from "@/lib/platforms";
import { resolveCategory } from "@/lib/categories";
import { GLOBAL_AI_PERSONA } from "@/lib/ai-customize";
import { FeedGrid, StaticFeedGrid } from "@/components/feed-grid";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import { AddVideoDialog, CustomUrlList } from "@/components/omnvid/add-video-dialog";
import { CategoryNavigation } from "@/components/omnvid/category-navigation";
import type { MediaItem } from "@/lib/aggregator/types";
import type { FeedFilter } from "@/lib/aggregator/types";
import { nativeVideosToMediaItems } from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";

const SORT_OPTIONS: { value: FeedFilter; label: string; icon: typeof Clock }[] = [
  { value: "trending", label: "Top Picks", icon: TrendingUp },
  { value: "latest", label: "Latest", icon: Clock },
  { value: "popular", label: "Most Viewed", icon: Flame },
];

export function CategoryBrowseView({
  onOpenAi,
  vertical = false,
}: {
  onOpenAi: () => void;
  vertical?: boolean;
}) {
  const { activeProfile, activeCategory, country, refresh, setActiveCategory } = useOmnvid();
  const [sort, setSort] = useState<FeedFilter>("trending");
  const [addOpen, setAddOpen] = useState(false);

  const category = activeCategory !== "all" ? resolveCategory(activeProfile.id, activeCategory) : undefined;
  const { data, isLoading, error } = useFeed({ filter: sort, country });

  // Merge this mode's uploaded videos (Prism in normal mode) into the feed so
  // they appear as an independent provider alongside the aggregated platforms.
  const mode = getActiveMode(activeProfile.id);
  const nativeItems = useMemo(
    () => nativeVideosToMediaItems(activeProfile.id, mode),
    [activeProfile.id, mode, data?.fetchedAt],
  );
  const feedItems = useMemo(
    () => [...nativeItems, ...(data?.items ?? [])],
    [nativeItems, data?.items],
  );

  const saved = listSaved(activeProfile.id);
  const followed = listFollowed(activeProfile.id);
  const recommended = useMemo<MediaItem[]>(
    () => recommendations(activeProfile.id, data?.items ?? [], followed),
    [data?.items, followed, activeProfile.id, sort],
  );

  const sections = activeProfile.sections ?? [];

  // A representative set of platforms for the "recommended platforms" strip.
  // Prism (the in-app normal-mode platform) is always included first so users
  // can see and discover their own uploaded-video platform.
  const priorityPlatforms = useMemo(
    () =>
      ["prism", "youtube", "dailymotion", "vimeo", "odysee", "bilibili", "twitch"]
        .map((id) => platformById(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [],
  );

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        {/* Horizontal category navigation bar — the rail is pinned to the top
            of the main frame so it stays visible while scrolling. Selecting a
            category keeps the bar visible and shows its expand panel below. */}
        <CategoryNavigation
          profile={activeProfile}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
          vertical={false}
          stickyRail={true}
          onRefresh={refresh}
        />

        {/* Main content */}
        <div className="mx-auto w-full max-w-6xl p-4 lg:p-6">
          {/* Context header */}
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-card/40 p-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                {category ? (
                  <>
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: category.color }}
                      aria-hidden="true"
                    />
                    <h2 className="text-xl font-bold text-foreground">{category.name}</h2>
                  </>
                ) : (
                  <h2 className="text-xl font-bold text-foreground">Browse all videos</h2>
                )}
              </div>
              <p className="max-w-2xl text-sm text-muted-foreground">
                {category?.description ??
                  "Every video across all platforms and subjects, in one place."}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Bot className="size-3.5" />
                AI assistant: {GLOBAL_AI_PERSONA.slice(0, 90)}…
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={onOpenAi}>
                <Sparkles className="size-4" />
                AI customize
              </Button>
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="size-4" />
                Add video
              </Button>
            </div>
          </div>

          {/* Sort */}
          <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Sort videos">
            {SORT_OPTIONS.map((option) => {
              const active = sort === option.value;
              return (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  className="gap-1.5"
                  aria-pressed={active}
                  onClick={() => setSort(option.value)}
                >
                  <option.icon className="size-3.5" aria-hidden="true" />
                  {option.label}
                </Button>
              );
            })}
            {category && (
              <span className="ml-auto text-xs text-muted-foreground">
                Browsing: {category.name}
              </span>
            )}
          </div>

          {/* Recommended platforms */}
          <section className="mb-4 flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Recommended platforms</h3>
            <div className="flex flex-wrap gap-2">
              {priorityPlatforms.map((platform) => (
                <a
                  key={platform.id}
                  href={platform.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-lg border border-border bg-card/40 px-3 py-1.5 text-xs hover:bg-accent"
                >
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: platform.color }}
                    aria-hidden="true"
                  />
                  {platform.name}
                </a>
              ))}
            </div>
          </section>

          {/* Feed */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                {category ? `${category.name} feed` : "Trending feed"}
              </h3>
              {isLoading && <span className="text-xs text-muted-foreground">Loading…</span>}
            </div>
            {error && (
              <p className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
                Feed error: {error.message}
              </p>
            )}
            <FeedGrid
              countryCode={country}
              filter={sort}
              items={feedItems}
              actions={(item) => (
                <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
              )}
            />
          </section>

          {/* Custom sections */}
          {sections.length > 0 && (
            <section className="mt-6 flex flex-col gap-3">
              <h3 className="text-sm font-semibold">Custom sections</h3>
              <div className="flex flex-col gap-4">
                {sections.map((section) => (
                  <div key={section.id} className="rounded-lg border border-border bg-card/40 p-3">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="text-sm font-medium">{section.icon}</span>
                      <h4 className="text-sm font-medium">{section.name}</h4>
                      {section.description && (
                        <span className="text-xs text-muted-foreground">· {section.description}</span>
                      )}
                    </div>
                    <CustomUrlList
                      profileId={activeProfile.id}
                      sectionId={section.id}
                      onChange={refresh}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Saved + recommended */}
          {saved.length > 0 && (
            <section className="mt-6 flex flex-col gap-3">
              <h3 className="text-sm font-semibold">Saved in this profile</h3>
              <StaticFeedGrid
                items={saved.map((item) => ({
                  id: item.id,
                  platformId: item.platformId,
                  title: item.title,
                  creator: item.creator,
                  url: item.url,
                  thumbnail: item.thumbnail,
                  isLive: false,
                  kind: "long" as const,
                }))}
                actions={(item) => (
                  <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
                )}
              />
            </section>
          )}

          {recommended.length > 0 && (
            <section className="mt-6 flex flex-col gap-3">
              <h3 className="text-sm font-semibold">Recommended for you</h3>
              <StaticFeedGrid
                items={recommended}
                actions={(item) => (
                  <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
                )}
              />
            </section>
          )}
        </div>
      </div>

      <AddVideoDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
