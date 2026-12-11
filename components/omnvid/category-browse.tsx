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

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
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
  toggleFollowPlatform,
} from "@/lib/library";
import { platformById } from "@/lib/platforms";
import { resolveCategory } from "@/lib/categories";
import { GLOBAL_CODE } from "@/lib/countries";
import {
  selectablePlatformsForScope,
  type SelectablePlatform,
} from "@/lib/country-platforms";
import { FeedGrid, StaticFeedGrid } from "@/components/feed-grid";
import { VideoCard } from "@/components/video-card";
import { VideoPlayer } from "@/components/video-player";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import { AddVideoDialog } from "@/components/omnvid/add-video-dialog";
import { CategoryNavigation, CategorySlider } from "@/components/omnvid/category-navigation";
import type { MediaItem } from "@/lib/aggregator/types";
import { nativeVideosToMediaItems } from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";

type SortOption = "trending" | "latest" | "popular" | "recommended";

const SORT_OPTIONS: { value: SortOption; label: string; icon: LucideIcon }[] = [
  { value: "trending", label: "Top Picks", icon: TrendingUp },
  { value: "latest", label: "Latest", icon: Clock },
  { value: "popular", label: "Most Viewed", icon: Flame },
  { value: "recommended", label: "Recommended", icon: Sparkles },
];

function publishedTime(item: MediaItem): number {
  return Date.parse(item.publishedAt ?? "") || 0;
}

function audience(item: MediaItem): number {
  return item.views ?? item.likes ?? 0;
}

/** Re-sorts a list of videos by the chosen sort option. "trending" keeps the
    feed's native (interleaved) order; "latest"/"popular" sort client-side. */
function sortByOption(items: MediaItem[], sort: SortOption): MediaItem[] {
  if (sort === "latest") return [...items].sort((a, b) => publishedTime(b) - publishedTime(a));
  if (sort === "popular") return [...items].sort((a, b) => audience(b) - audience(a));
  return items;
}

/** The video types shown under the Browse tab's own navigation bar.
 *  Subscriptions sits beside Live videos and surfaces content from the
 *  platforms the profile follows. */
const VIDEO_TYPES: { value: "long" | "short" | "live" | "subscriptions"; label: string; icon: LucideIcon }[] = [
  { value: "long", label: "Long videos", icon: Clapperboard },
  { value: "short", label: "Short videos", icon: Play },
  { value: "live", label: "Live videos", icon: Radio },
  { value: "subscriptions", label: "Subscriptions", icon: Bell },
];

/** Categorization under Long videos: General, Podcast, Courses and Movies. */
type LongSubFilter = "general" | "podcast" | "courses" | "movies";
const LONG_SUB_FILTERS: { value: LongSubFilter; label: string }[] = [
  { value: "general", label: "General" },
  { value: "podcast", label: "Podcast" },
  { value: "courses", label: "Courses" },
  { value: "movies", label: "Movies" },
];

/** Keyword sets used to categorize long-form videos into Podcast / Courses. */
const PODCAST_KEYWORDS = ["podcast", "audio", "talk show", "interview show"];
const COURSE_KEYWORDS = ["course", "tutorial", "lesson", "learn", "masterclass", "guide"];
const MOVIE_KEYWORDS = ["movie", "film", "full movie", "cinema", "feature film", "watch movie"];
const REEL_KEYWORDS = ["reel", "reels"];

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
    <section className="mt-4 flex flex-col gap-2">
      <h3 className="flex items-center gap-1.5 text-xs font-semibold">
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
  const [sort, setSort] = useState<SortOption>("trending");
  const [videoType, setVideoType] = useState<"long" | "short" | "live" | "subscriptions">("long");
  const [longSub, setLongSub] = useState<LongSubFilter>("general");
  const [shortTab, setShortTab] = useState<"my-clips" | "reels" | "shorts">("shorts");
  const [addOpen, setAddOpen] = useState(false);
  // Platforms shown inline before the "View all" expands the full list.
  const [platformsExpanded, setPlatformsExpanded] = useState(false);
  const PLATFORMS_COLLAPSED = 6;

  // Cascading category selection: the subcategory slider appears only when a
  // category is selected, and the related-terms slider appears only when a
  // subcategory is selected — they are not fixed, they render in sequence.
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(null);
  const [activeTopic, setActiveTopic] = useState<string | null>(null);
  // Selecting a different category resets the deeper levels so the cascade
  // always reflects the current category's subcategories and topics.
  useEffect(() => {
    setActiveSubcategory(null);
    setActiveTopic(null);
  }, [activeCategory]);

  // Open the Short-videos > My-clips view when the sidebar's "Clips" item is
  // clicked (the shell dispatches this event).
  useEffect(() => {
    const handler = () => {
      setVideoType("short");
      setShortTab("my-clips");
    };
    window.addEventListener("omnvid:open-clips", handler);
    return () => window.removeEventListener("omnvid:open-clips", handler);
  }, []);

  const category = activeCategory !== "all" ? resolveCategory(activeProfile.id, activeCategory) : undefined;

  // The selected subcategory (only valid within the selected category) and its
  // related terms — drives the cascading subcategory / related-terms sliders.
  const activeSub = useMemo(
    () => category?.subcategories.find((s) => s.id === activeSubcategory) ?? null,
    [category, activeSubcategory],
  );

  // Base feeds per content type. Long draws from the trending feed (all
  // providers' trending items); Short and Live use their own content feeds.
  const longFeed = useFeed({ filter: "trending", country });
  const shortsFeed = useFeed({ filter: "shorts", country });
  const liveFeed = useFeed({ filter: "live", country });
  const isLoading = longFeed.isLoading;
  const error = longFeed.error;

  // Merge this mode's uploaded videos (Prism in normal mode) into the long
  // feed so they appear as an independent provider alongside the platforms.
  const mode = getActiveMode(activeProfile.id);
  const nativeItems = useMemo(
    () => nativeVideosToMediaItems(activeProfile.id, mode),
    [activeProfile.id, mode, longFeed.data?.fetchedAt],
  );
  const followed = listFollowed(activeProfile.id);

  // Raw long-form items (uploads + trending feed), filtered to long-form.
  const longRawItems = useMemo(
    () =>
      [...nativeItems, ...(longFeed.data?.items ?? [])].filter(
        (item) => !item.isLive && item.kind !== "short",
      ),
    [nativeItems, longFeed.data],
  );

  // Raw short-form items (shorts feed + short-kind items from the trending feed).
  const shortRawItems = useMemo(() => {
    const seen = new Set<string>();
    const list: MediaItem[] = [];
    const push = (item?: MediaItem) => {
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        list.push(item);
      }
    };
    (shortsFeed.data?.items ?? []).forEach(push);
    (longFeed.data?.items ?? [])
      .filter((item) => item.kind === "short")
      .forEach(push);
    return list;
  }, [shortsFeed.data, longFeed.data]);

  // Raw live items.
  const liveRawItems = useMemo(
    () => liveFeed.data?.items ?? [],
    [liveFeed.data],
  );

  // Recommendations for each video type, filtered to that type.
  const longRecs = useMemo<MediaItem[]>(
    () =>
      recommendations(activeProfile.id, longFeed.data?.items ?? [], followed).filter(
        (item) => !item.isLive && item.kind !== "short",
      ),
    [longFeed.data?.items, followed, activeProfile.id],
  );
  const shortRecs = useMemo<MediaItem[]>(
    () =>
      recommendations(activeProfile.id, shortRawItems, followed).filter(
        (item) => item.kind === "short",
      ),
    [shortRawItems, followed, activeProfile.id],
  );
  const liveRecs = useMemo<MediaItem[]>(
    () =>
      recommendations(activeProfile.id, liveRawItems, followed).filter(
        (item) => item.isLive,
      ),
    [liveRawItems, followed, activeProfile.id],
  );

  // The list shown for each video type: the recommendations when the
  // "Recommended" sort is selected, otherwise the feed items re-sorted by the
  // chosen sort. This unifies Top Picks / Latest / Most Viewed / Recommended
  // across Long, Short and Live.
  const showRecs = sort === "recommended";
  const longItems = useMemo(
    () => (showRecs ? longRecs : sortByOption(longRawItems, sort)),
    [showRecs, longRecs, longRawItems, sort],
  );

  // Categorize the long-form list by General / Podcast / Courses / Movies.
  const longFiltered = useMemo(() => {
    if (longSub === "general") return longItems;
    let keywords: string[];
    if (longSub === "podcast") keywords = PODCAST_KEYWORDS;
    else if (longSub === "courses") keywords = COURSE_KEYWORDS;
    else keywords = MOVIE_KEYWORDS;
    return longItems.filter((item) => matchesKeywords(item, keywords));
  }, [longItems, longSub]);

  // Short list for the active sub-tab: reels or shorts.
  // "My clips" is intentionally empty: uploaded videos are not clips (the user
  // has not clipped anything). Uploads live on the channel page (My Videos),
  // not under clips.
  const shortItems = useMemo(() => {
    if (showRecs) return shortRecs;
    if (shortTab === "my-clips") return [];
    const reels = shortRawItems.filter((item) => matchesKeywords(item, REEL_KEYWORDS));
    if (shortTab === "reels") return sortByOption(reels, sort);
    return sortByOption(
      shortRawItems.filter((item) => !matchesKeywords(item, REEL_KEYWORDS)),
      sort,
    );
  }, [showRecs, shortRecs, shortTab, shortRawItems, sort]);

  const liveItems = useMemo(
    () => (showRecs ? liveRecs : sortByOption(liveRawItems, sort)),
    [showRecs, liveRecs, liveRawItems, sort],
  );

  // Subscriptions: content from the platforms this profile follows. Built from
  // the long-form feed (uploads + trending) filtered to followed platform IDs.
  const followedSet = useMemo(() => new Set(followed), [followed]);
  const subscriptionsItems = useMemo(
    () =>
      sortByOption(
        [...nativeItems, ...(longFeed.data?.items ?? [])].filter(
          (item) => followedSet.has(item.platformId),
        ),
        sort,
      ),
    [nativeItems, longFeed.data, followedSet, sort],
  );
  const [subsPlayer, setSubsPlayer] = useState<MediaItem | null>(null);

  const [shortPlayer, setShortPlayer] = useState<MediaItem | null>(null);
  const [livePlayer, setLivePlayer] = useState<MediaItem | null>(null);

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

        {/* Cascading sliders — the subcategory slider appears only when a
            category is selected, and the related-terms slider appears only
            when a subcategory is selected. Each uses the same slider format
            as the category rail and renders in sequence (not fixed). */}
        {category && (
          <CategorySlider
            label="Subcategories"
            items={category.subcategories.map((s) => ({ id: s.id, label: s.name }))}
            activeId={activeSubcategory}
            onSelect={(id) => {
              setActiveSubcategory(id);
              setActiveTopic(null);
            }}
          />
        )}
        {activeSub && (
          <CategorySlider
            label="Related terms"
            items={activeSub.topics.map((t) => ({ id: t, label: t }))}
            activeId={activeTopic}
            onSelect={setActiveTopic}
          />
        )}

        {/* Main content */}
        <div className="mx-auto w-full px-3 pt-2 pb-3 lg:px-4 lg:pb-4">
          {/* Selected-platforms strip. The country selector + "Globally
              popular" toggle now live in the top-bar Location dropdown (moved
              there to reduce duplication); only this strip stays here. */}
          <div className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-border bg-card/40 p-1.5">
            {/* Platforms selected — collapses to a few chips with a View all
                expander so long platform lists don't bloat the panel. */}
            {selectedPlatforms.length > 0 && (
              <div className="flex flex-1 flex-wrap items-center gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Platforms selected · {selectedPlatforms.length}
                </span>
                {(platformsExpanded
                  ? selectedPlatforms
                  : selectedPlatforms.slice(0, PLATFORMS_COLLAPSED)
                ).map((platform) => (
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
                {!platformsExpanded && selectedPlatforms.length > PLATFORMS_COLLAPSED && (
                  <button
                    type="button"
                    onClick={() => setPlatformsExpanded(true)}
                    className="rounded-md border border-dashed px-2 py-0.5 text-xs font-medium text-primary hover:bg-accent"
                  >
                    View all ({selectedPlatforms.length - PLATFORMS_COLLAPSED} more)
                  </button>
                )}
                {platformsExpanded && (
                  <button
                    type="button"
                    onClick={() => setPlatformsExpanded(false)}
                    className="rounded-md border border-dashed px-2 py-0.5 text-xs font-medium text-muted-foreground hover:bg-accent"
                  >
                    Show less
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Sub-navigation bar — the three video types, each with its own
              recommendations. Lives on the Browse tab so videos stay easy to
              browse by category. */}
          <div className="mb-2 flex items-center gap-1 border-b border-border pb-1" role="group" aria-label="Video type">
            {VIDEO_TYPES.map((type) => {
              const active = videoType === type.value;
              const Icon = type.icon;
              return (
                <Button
                  key={type.value}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  className="text-[11px]"
                  aria-pressed={active}
                  onClick={() => setVideoType(type.value)}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {type.label}
                </Button>
              );
            })}
            {(category || activeSubcategory || activeTopic) && (
              <span className="ml-auto truncate text-[11px] text-muted-foreground">
                Browsing: {category?.name ?? "All"}
                {activeSub ? ` · ${activeSub.name}` : ""}
                {activeTopic ? ` · ${activeTopic}` : ""}
              </span>
            )}
          </div>

          {/* ---------- Long videos ---------- */}
          {videoType === "long" && (
            <section className="flex flex-col gap-2">
              {/* Categorization under Long videos: General / Podcast / Courses */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Long video category">
                {LONG_SUB_FILTERS.map((sub) => {
                  const active = longSub === sub.value;
                  return (
                    <Button
                      key={sub.value}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      className="text-[11px]"
                      aria-pressed={active}
                      onClick={() => setLongSub(sub.value)}
                    >
                      {sub.label}
                    </Button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Sort videos">
                {SORT_OPTIONS.map((option) => {
                  const active = sort === option.value;
                  return (
                    <Button
                      key={option.value}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      className="text-[11px]"
                      aria-pressed={active}
                      onClick={() => setSort(option.value)}
                    >
                      <option.icon className="size-3.5" aria-hidden="true" />
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold">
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
                  filter={sort === "recommended" ? "trending" : sort}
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
            </section>
          )}

          {/* ---------- Short videos ---------- */}
          {videoType === "short" && (
            <section className="flex flex-col gap-2">
              {/* Sub-tabs: My clips (your clipped videos) / Reels / Shorts */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Short video category">
                {([
                  { value: "my-clips", label: "My clips" },
                  { value: "reels", label: "Reels" },
                  { value: "shorts", label: "Shorts" },
                ] as const).map((tab) => {
                  const active = shortTab === tab.value;
                  return (
                    <Button
                      key={tab.value}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      className="text-[11px]"
                      aria-pressed={active}
                      onClick={() => setShortTab(tab.value)}
                    >
                      {tab.label}
                    </Button>
                  );
                })}
              </div>

              {/* Sort bar — same Top Picks / Latest / Most Viewed / Recommended as the other types */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Sort short videos">
                {SORT_OPTIONS.map((option) => {
                  const active = sort === option.value;
                  return (
                    <Button
                      key={option.value}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      className="text-[11px]"
                      aria-pressed={active}
                      onClick={() => setSort(option.value)}
                    >
                      <option.icon className="size-3.5" aria-hidden="true" />
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              {shortItems.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  {sort === "recommended"
                    ? "No recommended shorts right now."
                    : shortTab === "my-clips"
                      ? "You haven't clipped any videos yet. Videos you upload appear on your channel page (My Videos), not under clips."
                      : "No shorts available right now."}
                </p>
              ) : (
                <ScrollArea className="w-full">
                  <ul className="flex gap-3">
                    {shortItems.map((item) => (
                      <li key={item.id} className="w-44 shrink-0">
                        <VideoCard
                          item={item}
                          onPlay={setShortPlayer}
                          compact
                          actions={<VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />}
                        />
                      </li>
                    ))}
                  </ul>
                  <ScrollBar orientation="horizontal" />
                </ScrollArea>
              )}
              <VideoPlayer item={shortPlayer} onOpenChange={(open) => !open && setShortPlayer(null)} />
            </section>
          )}

          {/* ---------- Live videos ---------- */}
          {videoType === "live" && (
            <section className="flex flex-col gap-2">
              {/* Sort bar — same Top Picks / Latest / Most Viewed / Recommended as the other types */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Sort live videos">
                {SORT_OPTIONS.map((option) => {
                  const active = sort === option.value;
                  return (
                    <Button
                      key={option.value}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      className="text-[11px]"
                      aria-pressed={active}
                      onClick={() => setSort(option.value)}
                    >
                      <option.icon className="size-3.5" aria-hidden="true" />
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              {liveItems.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  {sort === "recommended"
                    ? "No recommended live streams right now."
                    : "No live streams right now."}
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {liveItems.map((item) => (
                    <li key={item.id}>
                      <VideoCard
                        item={item}
                        onPlay={setLivePlayer}
                        compact
                        actions={<VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />}
                      />
                    </li>
                  ))}
                </ul>
              )}
              <VideoPlayer item={livePlayer} onOpenChange={(open) => !open && setLivePlayer(null)} />
            </section>
          )}

          {/* ---------- Subscriptions ---------- */}
          {videoType === "subscriptions" && (
            <section className="flex flex-col gap-2">
              {/* Followed platforms — chips with an unfollow toggle so the user
                  can manage subscriptions directly. */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Following · {followed.length}
                </span>
                {followed.length === 0 ? (
                  <span className="text-xs text-muted-foreground">
                    No subscriptions yet — follow platforms from the Platforms tab.
                  </span>
                ) : (
                  followed.map((platformId) => {
                    const platform = platformById(platformId);
                    return (
                      <button
                        key={platformId}
                        type="button"
                        onClick={() => {
                          toggleFollowPlatform(activeProfile.id, platformId);
                          refresh();
                        }}
                        className="flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-0.5 text-xs hover:bg-accent"
                      >
                        <span
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: platform?.color ?? "#888" }}
                          aria-hidden="true"
                        />
                        {platform?.name ?? platformId}
                        <span className="text-muted-foreground">✕</span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Sort bar — same Top Picks / Latest / Most Viewed / Recommended */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Sort subscriptions">
                {SORT_OPTIONS.map((option) => {
                  const active = sort === option.value;
                  return (
                    <Button
                      key={option.value}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      className="text-[11px]"
                      aria-pressed={active}
                      onClick={() => setSort(option.value)}
                    >
                      <option.icon className="size-3.5" aria-hidden="true" />
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              {subscriptionsItems.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  {followed.length === 0
                    ? "Follow platforms to see their videos here."
                    : "No videos from your subscriptions right now."}
                </p>
              ) : (
                <FeedGrid
                  countryCode={country}
                  filter={sort === "recommended" ? "trending" : sort}
                  items={subscriptionsItems}
                  actions={(item) => (
                    <VideoActionsMenu profile={activeProfile} item={item} onChange={() => {}} />
                  )}
                />
              )}
              <VideoPlayer item={subsPlayer} onOpenChange={(open) => !open && setSubsPlayer(null)} />
            </section>
          )}
        </div>
      </div>

      <AddVideoDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
