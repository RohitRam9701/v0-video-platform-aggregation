"use client";

import { useMemo, useState } from "react";
import {
  Clock,
  Flame,
  TrendingUp,
  Plus,
  Sparkles,
  Bot,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useFeed } from "@/hooks/use-feed";
import { setWorkspaceCategories } from "@/lib/profile-store";
import { WORKSPACES } from "@/lib/workspaces";
import { FEED_FILTERS, type FeedFilter } from "@/lib/aggregator/types";
import { FeedGrid, StaticFeedGrid } from "@/components/feed-grid";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import { AddVideoDialog, CustomUrlList } from "@/components/omnvid/add-video-dialog";
import {
  listSaved,
  recommendations,
  listFollowed,
} from "@/lib/library";
import { platformById } from "@/lib/platforms";
import type { MediaItem } from "@/lib/aggregator/types";

const SORT_OPTIONS: { value: FeedFilter; label: string; icon: typeof Clock }[] = [
  { value: "trending", label: "Top Picks", icon: TrendingUp },
  { value: "latest", label: "Latest", icon: Clock },
  { value: "popular", label: "Most Viewed", icon: Flame },
];

export function WorkspaceDashboard({
  onOpenAi,
}: {
  onOpenAi: () => void;
}) {
  const { activeProfile, activeWorkspace, country, refresh } = useOmnvid();
  const def = WORKSPACES[activeWorkspace];

  const availableFilters = def.behavior.feeds.filter((f) =>
    FEED_FILTERS.includes(f as FeedFilter),
  ) as FeedFilter[];
  const [sort, setSort] = useState<FeedFilter>(
    availableFilters.includes("trending") ? "trending" : availableFilters[0],
  );

  const { data, isLoading, error } = useFeed({ filter: sort, country });
  const [addOpen, setAddOpen] = useState(false);

  const selectedCategories = activeProfile.workspaces.categories[activeWorkspace] ?? [];
  const sections = activeProfile.workspaces.sections[activeWorkspace] ?? [];

  const saved = listSaved(activeProfile.id);
  const followed = listFollowed(activeProfile.id);
  const recommended = useMemo<MediaItem[]>(
    () => recommendations(activeProfile.id, data?.items ?? [], followed),
    [data?.items, followed, activeProfile.id, sort],
  );

  const priorityPlatforms = def.behavior.platformPriority
    .map((id) => platformById(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      {/* Workspace header */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-card/40 p-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: def.color }}
              aria-hidden="true"
            />
            <h2 className="text-xl font-bold text-foreground">{def.name}</h2>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">{def.description}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Bot className="size-3.5" />
            AI assistant: {def.behavior.aiPersona.slice(0, 90)}…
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

      {/* Category filter */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          Categories
        </div>
        <div className="flex flex-wrap gap-1.5">
          {def.categories.map((category) => {
            const selected = selectedCategories.includes(category.id);
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => {
                  const next = selected
                    ? selectedCategories.filter((id) => id !== category.id)
                    : [...selectedCategories, category.id];
                  setWorkspaceCategories(activeProfile.id, activeWorkspace, next);
                  refresh();
                }}
                className={`rounded-full border px-3 py-1 text-xs transition ${
                  selected
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:bg-accent"
                }`}
              >
                {category.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sort */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort videos">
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
              disabled={!availableFilters.includes(option.value)}
            >
              <option.icon className="size-3.5" aria-hidden="true" />
              {option.label}
            </Button>
          );
        })}
      </div>

      {/* Custom sections */}
      {sections.length > 0 && (
        <section className="flex flex-col gap-3">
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
                  workspaceId={activeWorkspace}
                  sectionId={section.id}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Priority platforms */}
      <section className="flex flex-col gap-2">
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
          <h3 className="text-sm font-semibold">{def.shortName} feed</h3>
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
          actions={(item) => (
            <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
          )}
        />
      </section>

      {/* Saved + recommended */}
      {saved.length > 0 && (
        <section className="flex flex-col gap-3">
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
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">Recommended for you</h3>
          <StaticFeedGrid
            items={recommended}
            actions={(item) => (
              <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
            )}
          />
        </section>
      )}

      <AddVideoDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
