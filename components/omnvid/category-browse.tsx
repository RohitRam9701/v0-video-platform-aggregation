"use client";

/**
 * Category browse view — the unified way to browse OmniVid.
 *
 * Replaces the former workspace dashboard. It combines the browse-by-subject
 * category navigation (the category rail IS the workspace) with the video
 * feed. Selecting a category sets the browse context; the feed shows the
 * aggregated platform videos with a category/topic context label.
 *
 * The category detail (subcategories + related terms) lives in the left
 * sidebar as a tall, narrow panel, so the feed area stays wide and uncrowded.
 * The Browse feed is driven by the selected country (set from the Platforms
 * tab) plus an optional "Globally popular" toggle; the "Platforms selected"
 * strip shows exactly which platforms the feed draws from.
 */

import { useMemo, useState } from "react";
import {
  Clapperboard,
  Clock,
  Flame,
  Play,
  Plus,
  Radio,
  Sparkles,
  TrendingUp,
  Globe,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useFeed } from "@/hooks/use-feed";
import {
  recommendations,
  listFollowed,
} from "@/lib/library";
import { resolveCategory } from "@/lib/categories";
import {
  COUNTRIES,
  GLOBAL_CODE,
  getCountry,
} from "@/lib/countries";
import {
  selectablePlatformsForScope,
  type SelectablePlatform,
} from "@/lib/country-platforms";
import { FeedGrid, StaticFeedGrid } from "@/components/feed-grid";
import { VideoCard } from "@/components/video-card";
import { VideoPlayer } from "@/components/video-player";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import { AddVideoDialog } from "@/components/omnvid/add-video-dialog";
import { CategoryNavigation } from "@/components/omnvid/category-navigation";
import type { MediaItem } from "@/lib/aggregator/types";
import type { FeedFilter } from "@/lib/aggregator/types";
import { nativeVideosToMediaItems } from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";

const SORT_OPTIONS: { value: FeedFilter; label: string; icon: LucideIcon }[] = [
  { value: "trending", label: "Top Picks", icon: TrendingUp },
  { value: "latest", label: "Latest", icon: Clock },
  { value: "popular", label: "Most Viewed", icon: Flame },
];

/** The three video types shown under the Browse tab's own navigation bar. */
const VIDEO_TYPES: { value: "long" | "short" | "live"; label: string; icon: LucideIcon }[] = [
  { value: "long", label: "Long videos", icon: Clapperboard },
  { value: "short", label: "Short videos", icon: Play },
  { value: "live", label: "Live videos", icon: Radio },
];

/** Categorization under Long videos: General, Podcast and Courses. */
type LongSubFilter = "general" | "podcast" | "courses";
const LONG_SUB_FILTERS: { value: LongSubFilter; label: string }[] = [
  { value: "general", label: "General" },
  { value: "podcast", label: "Podcast" },
  { value: "courses", label: "Courses" },
];

/** Keyword sets used to categorize long-form videos into Podcast / Courses. */
const PODCAST_KEYWORDS = ["podcast", "audio", "talk show", "interview show"];
const COURSE_KEYWORDS = ["course", "tutorial", "lesson", "learn", "masterclass", "guide"];

function matchesKeywords(item: MediaItem, keywords: string[]): boolean {
  const haystack = `${item.title} ${item.creator} ${(item.tags ?? []).join(" ")}`.toLowerCase();
  return keywords.some((kw) => haystack.includes(kw));
}

/** Globally popular videos — fetched only when mounted (the user enables the
    "Globally popular" toggle with a specific country selected). Draws from the
    Global scope's API platforms. */
function GlobalPopularSection({
  profile,
  onAction,
}: {
  profile: ReturnType<typeof useOmnvid>["activeProfile"];
  onAction: () => void;
}) {
  const { data, isLoading, error } = useFeed({ filter: "trending", country: GLOBAL_CODE });
  const items = data?.items ?? [];

  return (
    <section className="mt-6 flex flex-col gap-3">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold">
        <Globe className="size-4" />
        Globally popular
      </h3>
      {isLoading && <span className="text-xs text-muted-foreground">Loading…</span>}
      {error && (
        <p className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
          Feed error: {error.message}
        </p>
      )}
      {items.length === 0 && !isLoading ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No globally popular videos right now.
        </p>
      ) : (
        <StaticFeedGrid
          items={items}
          actions={(item) => (
            <VideoActionsMenu profile={profile} item={item} onChange={onAction} />
          )}
        />
      )}
    </section>
  );
}

export function CategoryBrowseView({
  onOpenAi,
  onOpenPlatform,
  globalPopular,
  setGlobalPopular,
}: {
  onOpenAi: () => void;
  onOpenPlatform: (platform: SelectablePlatform) => void;
  globalPopular: boolean;
  setGlobalPopular: (value: boolean) => void;
}) {
  const { activeProfile, activeCategory, country, setCountry, refresh, setActiveCategory } = useOmnvid();
  const [sort, setSort] = useState<FeedFilter>("trending");
  const [videoType, setVideoType] = useState<"long" | "short" | "live">("long");
  const [longSub, setLongSub] = useState<LongSubFilter>("general");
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

  // Categorize the long-form feed: General (all), Podcast and Courses.
  const longFiltered = useMemo(() => {
    if (longSub === "general") return feedItems;
    const keywords = longSub === "podcast" ? PODCAST_KEYWORDS : COURSE_KEYWORDS;
    return feedItems.filter((item) => matchesKeywords(item, keywords));
  }, [feedItems, longSub]);

  // Short-form and live feeds for the Short / Live views + their recommendations.
  const shortsFeed = useFeed({ filter: "shorts", country });
  const liveFeed = useFeed({ filter: "live", country });
  const [shortPlayer, setShortPlayer] = useState<MediaItem | null>(null);
  const [livePlayer, setLivePlayer] = useState<MediaItem | null>(null);

  const shortsItems = useMemo(() => {
    const seen = new Set<string>();
    const list: MediaItem[] = [];
    const push = (item?: MediaItem) => {
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        list.push(item);
      }
    };
    (shortsFeed.data?.items ?? []).forEach(push);
    (data?.items ?? [])
      .filter((item) => item.kind === "short")
      .forEach(push);
    return list;
  }, [shortsFeed.data, data?.items]);

  const liveItems = useMemo(
    () => liveFeed.data?.items ?? [],
    [liveFeed.data],
  );

  const followed = listFollowed(activeProfile.id);

  // Recommendations for each video type, filtered to that type.
  const longRecs = useMemo<MediaItem[]>(
    () =>
      recommendations(activeProfile.id, data?.items ?? [], followed).filter(
        (item) => !item.isLive && item.kind !== "short",
      ),
    [data?.items, followed, activeProfile.id],
  );
  const shortRecs = useMemo<MediaItem[]>(
    () =>
      recommendations(activeProfile.id, shortsItems, followed).filter(
        (item) => item.kind === "short",
      ),
    [shortsItems, followed, activeProfile.id],
  );
  const liveRecs = useMemo<MediaItem[]>(
    () =>
      recommendations(activeProfile.id, liveItems, followed).filter(
        (item) => item.isLive,
      ),
    [liveItems, followed, activeProfile.id],
  );

  // The platforms the Browse feed draws from: the selected country's platforms,
  // plus the globally popular platforms when the toggle is on.
  const countryPlatforms = useMemo(
    () => selectablePlatformsForScope(country),
    [country],
  );
  const globalPlatforms = useMemo(
    () => selectablePlatformsForScope(GLOBAL_CODE),
    [],
  );
  const selectedPlatforms = useMemo(() => {
    const list = [...countryPlatforms];
    if (globalPopular && country !== GLOBAL_CODE) {
      for (const g of globalPlatforms) {
        if (!list.some((p) => p.id === g.id)) list.push(g);
      }
    }
    return list;
  }, [countryPlatforms, globalPlatforms, globalPopular, country]);

  const countryName = getCountry(country).name;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        {/* Horizontal category navigation bar — pinned to the top of the main
            frame so it stays visible while scrolling. */}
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
          {/* Compact context header — browse sources + selected platforms. The
              category identity and its subcategories/terms now live in the
              left sidebar, so this header stays thin and the feed gets more
              room. */}
          <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-card/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {category ? (
                  <>
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: category.color }}
                      aria-hidden="true"
                    />
                    <h2 className="truncate text-sm font-bold text-foreground">
                      {category.name}
                    </h2>
                  </>
                ) : (
                  <h2 className="text-sm font-bold text-foreground">
                    Browse all videos
                  </h2>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button variant="outline" size="sm" onClick={onOpenAi} className="h-8">
                  <Sparkles className="size-3.5" />
                  AI
                </Button>
                <Button size="sm" onClick={() => setAddOpen(true)} className="h-8">
                  <Plus className="size-3.5" />
                  Add
                </Button>
              </div>
            </div>

            {/* Browse sources control — country + globally popular toggle. */}
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <Globe className="size-3.5" aria-hidden="true" />
                Country
                <select
                  aria-label="Browse country"
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                  className="h-7 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value={GLOBAL_CODE}>Global</option>
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <input
                  type="checkbox"
                  className="size-3.5 accent-primary"
                  checked={globalPopular}
                  onChange={(event) => setGlobalPopular(event.target.checked)}
                />
                Globally popular
              </label>
              <span className="text-[11px] text-muted-foreground">
                {countryName}
                {globalPopular && country !== GLOBAL_CODE ? " + global" : ""}
              </span>
            </div>

            {/* Platforms selected — the platforms the Browse feed draws from. */}
            {selectedPlatforms.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Platforms selected
                </span>
                <div className="flex flex-1 flex-wrap gap-1">
                  {selectedPlatforms.map((platform) => (
                    <button
                      key={platform.id}
                      type="button"
                      onClick={() => onOpenPlatform(platform)}
                      className="flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-0.5 text-xs hover:bg-accent"
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: platform.color }}
                        aria-hidden="true"
                      />
                      {platform.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sub-navigation bar — the three video types, each with its own
              recommendations. Lives on the Browse tab so videos stay easy to
              browse by category. */}
          <div className="mb-4 flex items-center gap-2 border-b border-border pb-2" role="group" aria-label="Video type">
            {VIDEO_TYPES.map((type) => {
              const active = videoType === type.value;
              const Icon = type.icon;
              return (
                <Button
                  key={type.value}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  className="gap-1.5"
                  aria-pressed={active}
                  onClick={() => setVideoType(type.value)}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {type.label}
                </Button>
              );
            })}
            {category && (
              <span className="ml-auto text-xs text-muted-foreground">
                Browsing: {category.name}
              </span>
            )}
          </div>

          {/* ---------- Long videos ---------- */}
          {videoType === "long" && (
            <section className="flex flex-col gap-4">
              {/* Categorization under Long videos: General / Podcast / Courses */}
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Long video category">
                {LONG_SUB_FILTERS.map((sub) => {
                  const active = longSub === sub.value;
                  return (
                    <Button
                      key={sub.value}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      className="gap-1.5"
                      aria-pressed={active}
                      onClick={() => setLongSub(sub.value)}
                    >
                      {sub.label}
                    </Button>
                  );
                })}
              </div>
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
                    >
                      <option.icon className="size-3.5" aria-hidden="true" />
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">
                    Long videos · {LONG_SUB_FILTERS.find((s) => s.value === longSub)?.label} · {category ? category.name : "All subjects"}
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
                  items={longFiltered}
                  actions={(item) => (
                    <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
                  )}
                />
              </div>

              {/* Globally popular — shown when the toggle is on and a
                  specific (non-Global) country is selected, so users get both
                  their country's platforms and globally popular content. The
                  section fetches its own feed, so it only loads when shown. */}
              {globalPopular && country !== GLOBAL_CODE && (
                <GlobalPopularSection
                  profile={activeProfile}
                  onAction={() => {}}
                />
              )}

              {longRecs.length > 0 && (
                <section className="mt-6 flex flex-col gap-3">
                  <h3 className="text-sm font-semibold">Recommended for you</h3>
                  <StaticFeedGrid
                    items={longRecs}
                    actions={(item) => (
                      <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
                    )}
                  />
                </section>
              )}
            </section>
          )}

          {/* ---------- Short videos ---------- */}
          {videoType === "short" && (
            <section className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">My clips · Shorts and Reels</h3>
                <span className="text-xs text-muted-foreground">{shortsItems.length} shorts</span>
              </div>
              {shortsItems.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No shorts available right now.
                </p>
              ) : (
                <ScrollArea className="w-full">
                  <ul className="flex gap-3">
                    {shortsItems.map((item) => (
                      <li key={item.id} className="w-44 shrink-0">
                        <VideoCard item={item} onPlay={setShortPlayer} compact />
                      </li>
                    ))}
                  </ul>
                  <ScrollBar orientation="horizontal" />
                </ScrollArea>
              )}
              <VideoPlayer item={shortPlayer} onOpenChange={(open) => !open && setShortPlayer(null)} />

              {shortRecs.length > 0 && (
                <section className="mt-6 flex flex-col gap-3">
                  <h3 className="text-sm font-semibold">Recommended for you</h3>
                  <StaticFeedGrid
                    items={shortRecs}
                    actions={(item) => (
                      <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
                    )}
                  />
                </section>
              )}
            </section>
          )}

          {/* ---------- Live videos ---------- */}
          {videoType === "live" && (
            <section className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                  <Radio className="size-4" />
                  Live videos
                </h3>
                <span className="text-xs text-muted-foreground">{liveItems.length} live now</span>
              </div>
              {liveItems.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No live streams right now.
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {liveItems.map((item) => (
                    <li key={item.id}>
                      <VideoCard item={item} onPlay={setLivePlayer} compact />
                    </li>
                  ))}
                </ul>
              )}
              <VideoPlayer item={livePlayer} onOpenChange={(open) => !open && setLivePlayer(null)} />

              {liveRecs.length > 0 && (
                <section className="mt-6 flex flex-col gap-3">
                  <h3 className="text-sm font-semibold">Recommended for you</h3>
                  <StaticFeedGrid
                    items={liveRecs}
                    actions={(item) => (
                      <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
                    )}
                  />
                </section>
              )}
            </section>
          )}
        </div>
      </div>

      <AddVideoDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
