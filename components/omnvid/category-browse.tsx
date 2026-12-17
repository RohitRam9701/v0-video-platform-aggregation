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
  UserCheck,
  Clapperboard,
  Clock,
  Flame,
  LayoutGrid,
  ListVideo,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Users,
  Globe,
  Music,
  Disc3,
  Podcast,
  GraduationCap,
  Film,
  Newspaper,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { getProfileApiConfig, getActiveChannel } from "@/lib/profile-store";
import { useFeed, useSearchFeed } from "@/hooks/use-feed";
import { appPrompt } from "@/components/omnvid/app-dialog-provider";
import {
  recommendations,
  listFollowed,
  listFollowedChannels,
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
import { AddVideoDialog } from "@/components/omnvid/add-video-dialog";
import { StatusStrip } from "@/components/omnvid/status-strip";
import { CategoryNavigation, CategorySlider } from "@/components/omnvid/category-navigation";
import {
  SearchResults,
  type SearchVideoType,
  type PricingFilter,
  type SortOption,
} from "@/components/omnvid/search-view";
import type { MediaItem } from "@/lib/aggregator/types";
import { listNativeVideos, nativeVideosToMediaItems } from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";
import { cn } from "@/lib/utils";
import { isChannelBlocked } from "@/lib/channel-moderation";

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
 *  Long / Short / Live / Subscriptions drive the feed; All / Channels /
 *  Playlist filter search results (and All also shows every search result). */
const VIDEO_TYPES: { value: SearchVideoType; label: string; icon: LucideIcon }[] = [
  { value: "all", label: "All", icon: LayoutGrid },
  { value: "long", label: "Long videos", icon: Clapperboard },
  { value: "short", label: "Short videos", icon: Play },
  { value: "live", label: "Live videos", icon: Radio },
  { value: "subscriptions", label: "Subscriptions", icon: Bell },
  { value: "following", label: "Following", icon: UserCheck },
  { value: "channels", label: "Channels", icon: Users },
  { value: "playlist", label: "Playlist", icon: ListVideo },
];

/** Shared media categories shown beneath the primary Browse filters. */
type LongSubFilter = "all" | "music" | "albums" | "podcasts" | "courses" | "movies" | "news" | "custom";
const LONG_SUB_FILTERS: { value: LongSubFilter; label: string; icon: LucideIcon }[] = [
  { value: "all", label: "All", icon: LayoutGrid },
  { value: "music", label: "Music", icon: Music },
  { value: "albums", label: "Albums", icon: Disc3 },
  { value: "podcasts", label: "Podcasts", icon: Podcast },
  { value: "courses", label: "Courses", icon: GraduationCap },
  { value: "movies", label: "Movies", icon: Film },
  { value: "news", label: "News", icon: Newspaper },
];
const MEDIA_CATEGORY_KEYWORDS: Record<Exclude<LongSubFilter, "all" | "custom">, string[]> = {
  music: ["music", "song", "audio", "track", "singer"],
  albums: ["album", "discography", "music collection"],
  podcasts: ["podcast", "talk show", "interview show"],
  courses: ["course", "tutorial", "lesson", "learn", "masterclass", "guide"],
  movies: ["movie", "film", "full movie", "cinema", "feature film", "watch movie"],
  news: ["news", "breaking", "headline", "report"],
};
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
  searchQuery = "",
  onClearSearch,
}: {
  onOpenAi: () => void;
  onOpenPlatform: (platform: SelectablePlatform) => void;
  globalPopular: boolean;
  setGlobalPopular: (value: boolean) => void;
  /** Active search query from the top bar (renders search results inline). */
  searchQuery?: string;
  /** Clear the active search (returns the mainframe to the feed). */
  onClearSearch?: () => void;
}) {
  const { activeProfile, activeCategory, country, setCountry, refresh, setActiveCategory } = useOmnvid();
  const [sort, setSort] = useState<SortOption>("trending");
  const [videoType, setVideoType] = useState<SearchVideoType>("all");
  const [longSub, setLongSub] = useState<LongSubFilter>("all");
  const [customMediaKeyword, setCustomMediaKeyword] = useState("");
  // Free / Paid filter (lives in the second navigation bar, middle section).
  const [pricing, setPricing] = useState<PricingFilter>("free");
  const [shortTab, setShortTab] = useState<"reels" | "shorts">("shorts");
  const [addOpen, setAddOpen] = useState(false);
  // Platforms shown inline before the "View all" expands the full list.
  const [platformsExpanded, setPlatformsExpanded] = useState(false);
  const [moderationVersion, setModerationVersion] = useState(0);
  const PLATFORMS_COLLAPSED = 6;

  useEffect(() => {
    const syncModeration = () => setModerationVersion((version) => version + 1);
    window.addEventListener("omnivid:channel-moderation-changed", syncModeration);
    return () => window.removeEventListener("omnivid:channel-moderation-changed", syncModeration);
  }, []);

  // Cascading category selection: the subcategory slider appears only when a
  // category is selected, and the related-terms slider appears only when a
  // subcategory is selected — they are not fixed, they render in sequence.
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(null);
  const [activeTopic, setActiveTopic] = useState<string | null>(null);
  const [activeSubTopic, setActiveSubTopic] = useState<string | null>(null);
  // Selecting a different category resets the deeper levels so the cascade
  // always reflects the current category's subcategories and topics.
  useEffect(() => {
    setActiveSubcategory(null);
    setActiveTopic(null);
    setActiveSubTopic(null);
  }, [activeCategory]);

  const category = activeCategory !== "all" ? resolveCategory(activeProfile.id, activeCategory) : undefined;

  // The selected subcategory (only valid within the selected category) and its
  // related terms — drives the cascading subcategory / related-terms sliders.
  const activeSub = useMemo(
    () => category?.subcategories.find((s) => s.id === activeSubcategory) ?? null,
    [category, activeSubcategory],
  );

  // Build a background search query from the cascading category selection.
  // When any level is chosen (category / subcategory / related term / sub-related
  // term), the app searches in the background with those terms and loads the
  // matching videos — instead of showing the same generic trending feed.
  const categoryQuery = useMemo(() => {
    if (activeCategory === "all") return "";
    const parts: string[] = [];
    if (category) parts.push(category.name);
    if (activeSub) parts.push(activeSub.name);
    if (activeTopic) parts.push(activeTopic);
    if (activeSubTopic) parts.push(activeSubTopic);
    return parts.join(" ").trim();
  }, [activeCategory, category, activeSub, activeTopic, activeSubTopic]);

  // Background search that fires whenever the category query changes.
  // Returns null key when no category is selected (SWR won't fetch).
  const categorySearch = useSearchFeed(
    categoryQuery.length >= 2 ? categoryQuery : "",
    country,
  );

  // When a category is selected, use the search results as the content;
  // otherwise fall back to the normal feed.
  const isCategorySearch = categoryQuery.length >= 2;
  const categoryItems = categorySearch.data?.items ?? [];

  // Whether a search query is active — drives inline search results.
  const hasSearch = searchQuery.trim().length >= 2;
  // Free / Paid filter predicate: Paid shows only paid videos; Free shows
  // everything that is not paid (free + unpriced public items).
  const byPricing = (item: MediaItem) =>
    pricing === "paid" ? item.pricing === "paid" : item.pricing !== "paid";

  // Base feeds per content type. Long draws from the trending feed (all
  // providers' trending items); Short and Live use their own content feeds.
  const longFeed = useFeed({ filter: "trending", country });
  const shortsFeed = useFeed({ filter: "shorts", country });
  const liveFeed = useFeed({ filter: "live", country });
  const isLoading = longFeed.isLoading;
  const error = longFeed.error;

  // Re-fetch all three feeds (long / shorts / live) when the refresh button
  // in the navigation bar is clicked.
  const handleRefresh = () => {
    longFeed.refresh();
    shortsFeed.refresh();
    liveFeed.refresh();
  };
  const isRefreshing = longFeed.isValidating;

  // Merge this mode's uploaded videos (Prism in normal mode) into the long
  // feed so they appear as an independent provider alongside the platforms.
  const mode = getActiveMode(activeProfile.id);
  const activeChannel = getActiveChannel(activeProfile.id, mode);
  const nativeItems = useMemo(() => {
    const ownedVideos = listNativeVideos(activeProfile.id, mode);
    const firstChannelId = getActiveChannel(activeProfile.id, mode)?.id;
    const channelVideoIds = new Set(ownedVideos.filter(video => video.channelId === activeChannel?.id || (!video.channelId && activeChannel?.id === firstChannelId)).map(video => video.id));
    return nativeVideosToMediaItems(activeProfile.id, mode).filter(item => channelVideoIds.has(item.id));
  }, [activeProfile.id, mode, activeChannel?.id, longFeed.data?.fetchedAt]);
  const followed = listFollowed(activeProfile.id);
  const followedChannels = listFollowedChannels(activeProfile.id);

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
      if (item && !isChannelBlocked(item.creator) && !seen.has(item.id)) {
        seen.add(item.id);
        list.push(item);
      }
    };
    (shortsFeed.data?.items ?? []).forEach(push);
    (longFeed.data?.items ?? [])
      .filter((item) => item.kind === "short")
      .forEach(push);
    return list;
  }, [shortsFeed.data, longFeed.data, moderationVersion]);

  // Raw live items.
  const liveRawItems = useMemo(
    () => (liveFeed.data?.items ?? []).filter((item) => !isChannelBlocked(item.creator)),
    [liveFeed.data, moderationVersion],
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

  // Media categories are keyword-based across provider metadata.
  const longFiltered = useMemo(() => {
    const source = isCategorySearch ? categoryItems : longItems;
    if (longSub === "all") return source.filter(byPricing);
    const keywords = longSub === "custom"
      ? (customMediaKeyword ? [customMediaKeyword.toLowerCase()] : [])
      : MEDIA_CATEGORY_KEYWORDS[longSub];
    return source.filter((item) => matchesKeywords(item, keywords)).filter(byPricing);
  }, [isCategorySearch, categoryItems, longItems, longSub, customMediaKeyword, pricing]);

  // Short list for the active sub-tab: reels or shorts. My Clips lives in Library.
  const shortItems = useMemo(() => {
    if (isCategorySearch) return sortByOption(categoryItems, sort).filter((item) => !isChannelBlocked(item.creator)).filter(byPricing);
    if (showRecs) return shortRecs.filter((item) => !isChannelBlocked(item.creator)).filter(byPricing);
    const reels = shortRawItems.filter((item) => matchesKeywords(item, REEL_KEYWORDS));
    if (shortTab === "reels") return sortByOption(reels, sort).filter(byPricing);
    return sortByOption(
      shortRawItems.filter((item) => !matchesKeywords(item, REEL_KEYWORDS)),
      sort,
    ).filter(byPricing);
  }, [isCategorySearch, categoryItems, showRecs, shortRecs, shortTab, shortRawItems, sort, pricing]);

  const liveItems = useMemo(
    () => {
      const source = isCategorySearch ? categoryItems : (showRecs ? liveRecs : sortByOption(liveRawItems, sort));
      return source.filter(byPricing);
    },
    [isCategorySearch, categoryItems, showRecs, liveRecs, liveRawItems, sort, pricing],
  );

  // "All" view: a single combined feed of long + short + live items,
  // de-duplicated by id and pricing-filtered, shown under the "All" tab.
  // When a category is selected, use the background search results instead.
  const allItems = useMemo(() => {
    let list: MediaItem[];
    if (isCategorySearch) {
      const seen = new Set<string>();
      list = [];
      for (const item of categoryItems) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          list.push(item);
        }
      }
    } else {
      const seen = new Set<string>();
      list = [];
      const push = (item?: MediaItem) => {
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          list.push(item);
        }
      };
      [...longItems, ...shortItems, ...liveItems].forEach(push);
    }
    if (longSub === "all") return list;
    const keywords = longSub === "custom"
      ? (customMediaKeyword ? [customMediaKeyword.toLowerCase()] : [])
      : MEDIA_CATEGORY_KEYWORDS[longSub];
    return list.filter((item) => matchesKeywords(item, keywords));
  }, [isCategorySearch, categoryItems, longItems, shortItems, liveItems, longSub, customMediaKeyword]);

  // Subscriptions: content from the platforms this profile follows. Built from
  // the long-form feed (uploads + trending) filtered to followed platform IDs.
  const followedSet = useMemo(() => new Set(followed), [followed]);
  const subscriptionsItems = useMemo(
    () => {
      if (isCategorySearch) {
        return sortByOption(
          categoryItems.filter((item) => followedSet.has(item.platformId)),
          sort,
        ).filter(byPricing);
      }
      return sortByOption(
        [...nativeItems, ...(longFeed.data?.items ?? [])].filter(
          (item) => followedSet.has(item.platformId),
        ),
        sort,
      ).filter(byPricing);
    },
    [isCategorySearch, categoryItems, nativeItems, longFeed.data, followedSet, sort, pricing],
  );
  const [subsPlayer, setSubsPlayer] = useState<MediaItem | null>(null);
  const followingItems = useMemo(() => {
    const creators = new Set(followedChannels.map(name => name.toLowerCase()));
    const unique = new Map<string, MediaItem>();
    for (const item of [...nativeItems, ...longRawItems, ...shortRawItems, ...liveRawItems]) {
      if (!isChannelBlocked(item.creator) && creators.has(item.creator.toLowerCase())) unique.set(item.id, item);
    }
    return sortByOption([...unique.values()].filter(byPricing), sort);
  }, [followedChannels, nativeItems, longRawItems, shortRawItems, liveRawItems, sort, pricing, moderationVersion]);
  const [followingPlayer, setFollowingPlayer] = useState<MediaItem | null>(null);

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
    // Exclude platforms whose access the user has turned OFF (deny-list), so
    // the "Platforms selected" strip never shows a disabled platform.
    let disabled: string[] = [];
    try {
      disabled = getProfileApiConfig(activeProfile.id).disabledProviders;
    } catch {
      disabled = [];
    }
    const disabledSet = new Set(disabled);
    const list = [...countryPlatforms].filter((p) => !disabledSet.has(p.id));
    if (globalPopular && country !== GLOBAL_CODE) {
      for (const g of globalPlatforms) {
        if (!list.some((p) => p.id === g.id) && !disabledSet.has(g.id)) list.push(g);
      }
    }
    return list;
  }, [countryPlatforms, globalPlatforms, globalPopular, country, activeProfile.id]);

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        {/* Platforms selected strip — placed above the category rail for an
            efficient, top-anchored layout. */}
        <div className="px-3 pt-2 lg:px-4">
          <div className="mb-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-border bg-card/40 p-1.5">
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
        </div>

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
            level="subcategory"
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
            level="related"
            items={activeSub.topics.map((t) => ({ id: t.name, label: t.name }))}
            activeId={activeTopic}
            onSelect={(id) => {
              setActiveTopic(id);
              setActiveSubTopic(null);
            }}
          />
        )}
        {activeTopic && (() => {
          const activeTopicObj = activeSub?.topics.find((t) => t.name === activeTopic);
          if (!activeTopicObj || activeTopicObj.subRelatedTerms.length === 0) return null;
          return (
            <CategorySlider
              label="Sub-related terms"
              level="subRelated"
              items={activeTopicObj.subRelatedTerms.map((s) => ({ id: s, label: s }))}
              activeId={activeSubTopic}
              onSelect={setActiveSubTopic}
            />
          );
        })()}

        {/* Main content */}
        <div className="mx-auto w-full px-3 pt-2 pb-3 lg:px-4 lg:pb-4">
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
            {/* Sort options — Top Picks / Latest / Most Viewed / Recommended,
                moved to the far right of the nav bar (shared by every video
                type) so per-section sort bars are no longer needed. */}
            <div className="ml-auto flex items-center gap-1 border-l border-border pl-3" role="group" aria-label="Sort videos">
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
          </div>

          {/* Second navigation bar — three sections on one line, separated by
              vertical dividers so they never overlap:
              All/Music/Albums/Podcasts/Courses/Movies/News | Free/Paid | Browsing context. */}
          <div className="mb-2 flex flex-wrap items-center gap-2 border-b border-border pb-1">
            {/* Section 1: Shared media categories */}
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Media category">
              {LONG_SUB_FILTERS.map((sub) => {
                const active = longSub === sub.value;
                return (
                  <Button key={sub.value} type="button" size="sm" variant={active ? "default" : "outline"} className="text-[11px]" aria-pressed={active} onClick={() => setLongSub(sub.value)}>
                    <sub.icon className="mr-1 size-3.5" />{sub.label}
                  </Button>
                );
              })}
              <Button type="button" size="sm" variant={longSub === "custom" ? "default" : "outline"} className="text-[11px]" onClick={async () => {
                const value = await appPrompt("Name your custom media filter. Enter a keyword to match titles, creators, or tags.", customMediaKeyword, "Custom media filter");
                if (value?.trim()) { setCustomMediaKeyword(value.trim()); setLongSub("custom"); }
              }}>
                <SlidersHorizontal className="mr-1 size-3.5" />+ Custom filter
              </Button>
            </div>
            {/* Section 2 (middle): Free / Paid — a clean segmented toggle,
                enclosed by thick highlighted vertical bars that span the full
                height so they sit flush against the nav-bar separator lines,
                with proper spacing on both sides. */}
            <div className="flex items-stretch" role="group" aria-label="Free or paid">
              <span aria-hidden="true" className="w-1 self-stretch bg-primary/50" />
              <div className="flex items-center gap-2 px-3">
                <div className="relative inline-flex h-7 w-32 select-none overflow-hidden rounded-lg border border-border bg-muted/40 p-0.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute top-0.5 bottom-0.5 left-0.5 w-1/2 rounded-md bg-background shadow-sm transition-all duration-200",
                      pricing === "paid" && "left-[calc(50%+0.125rem)]",
                    )}
                  />
                  <button
                    type="button"
                    aria-pressed={pricing === "free"}
                    onClick={() => setPricing("free")}
                    className="relative z-10 flex flex-1 items-center justify-center rounded-md text-[11px] font-bold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                  >
                    <span className={cn(pricing === "free" ? "text-foreground" : "text-muted-foreground/60")}>
                      Free
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={pricing === "paid"}
                    onClick={() => setPricing("paid")}
                    className="relative z-10 flex flex-1 items-center justify-center rounded-md text-[11px] font-bold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                  >
                    <span className={cn(pricing === "paid" ? "text-foreground" : "text-muted-foreground/60")}>
                      Paid
                    </span>
                  </button>
                </div>
              </div>
              <span aria-hidden="true" className="w-1 self-stretch bg-primary/50" />
            </div>
            {/* Section 3: Browsing context + refresh button on the far right */}
            <div className="ml-auto flex items-center gap-2 border-l border-border pl-2">
              {(category || activeSubcategory || activeTopic || activeSubTopic) && (
                <span className="truncate text-[11px] text-muted-foreground">
                  Browsing: {category?.name ?? "All"}
                  {activeSub ? ` · ${activeSub.name}` : ""}
                  {activeTopic ? ` · ${activeTopic}` : ""}
                  {activeSubTopic ? ` · ${activeSubTopic}` : ""}
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 gap-1 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={handleRefresh}
                disabled={isRefreshing}
                aria-label="Refresh feed"
                title="Refresh feed"
              >
                <RefreshCw
                  className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>
            </div>
          </div>

          {/* Content: inline search results when searching, otherwise the feed
              (All / Channels / Playlist tabs only filter search results). */}
          {hasSearch ? (
            <SearchResults
              query={searchQuery}
              country={country}
              activeProfile={activeProfile}
              mode={mode}
              filter={videoType}
              pricing={pricing}
              sort={sort}
            />
          ) : (
            <>
          {/* ---------- All videos (default) ---------- */}
          {videoType === "all" && (
            <section className="flex flex-col gap-2">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold">
                    {isCategorySearch
                      ? `${categoryQuery} · ${category ? category.name : ""}`
                      : `All videos · ${category ? category.name : "All subjects"}`}
                  </h3>
                  {(isLoading || (isCategorySearch && categorySearch.isLoading)) && (
                    <span className="text-xs text-muted-foreground">Searching…</span>
                  )}
                </div>
                {(isCategorySearch ? categorySearch.error : error) && (
                  <p className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
                    {isCategorySearch ? "Search error" : "Feed error"}: {(isCategorySearch ? categorySearch.error : error)?.message}
                  </p>
                )}
                <FeedGrid
                  countryCode={country}
                  filter={sort === "recommended" ? "trending" : sort}
                  items={allItems}
                />
              </div>
              {globalPopular && country !== GLOBAL_CODE && (
                <GlobalPopularSection
                  profile={activeProfile}
                  onAction={() => {}}
                />
              )}
            </section>
          )}

          {/* ---------- Long videos ---------- */}
          {videoType === "long" && (
            <section className="flex flex-col gap-2">

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold">
                    Long videos · {LONG_SUB_FILTERS.find((s) => s.value === longSub)?.label} · {category ? category.name : "All subjects"}
                  </h3>
                  {isLoading && <span className="text-xs text-muted-foreground">Loading…</span>}
                </div>
                {(isCategorySearch ? categorySearch.error : error) && (
                  <p className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
                    {isCategorySearch ? "Search error" : "Feed error"}: {(isCategorySearch ? categorySearch.error : error)?.message}
                  </p>
                )}
                <FeedGrid
                  countryCode={country}
                  filter={sort === "recommended" ? "trending" : sort}
                  items={longFiltered}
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

              {shortItems.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
{sort === "recommended" ? "No recommended shorts right now." : "No shorts available right now."}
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
                      />
                    </li>
                  ))}
                </ul>
              )}
              <VideoPlayer item={livePlayer} onOpenChange={(open) => !open && setLivePlayer(null)} />
            </section>
          )}

          {/* ---------- Following channels ---------- */}
          {videoType === "following" && (
            <section className="flex flex-col gap-3">
              <StatusStrip audience="followers" />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Following & channel subscriptions · {followedChannels.length}</span>
                {followedChannels.map(creator => <span key={creator} className="rounded-md border border-border px-2 py-1 text-xs">{creator}</span>)}
              </div>
              <p className="text-[11px] text-muted-foreground">Channel follows and subscriptions made inside OmniVid appear here together. External account subscriptions appear only when a provider API returns them. The current YouTube API-key connection cannot read a user’s subscription list.</p>
              {followingItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">{followedChannels.length ? "No videos from followed channels are available in the current feeds." : "Follow channels from a video card to see their videos here."}</p>
              ) : <FeedGrid countryCode={country} filter={sort === "recommended" ? "trending" : sort} items={followingItems} />}
              <VideoPlayer item={followingPlayer} onOpenChange={open => !open && setFollowingPlayer(null)} />
            </section>
          )}

          {/* ---------- Subscriptions ---------- */}
          {videoType === "subscriptions" && (
            <section className="flex flex-col gap-2">
              <StatusStrip audience="subscribers" />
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
                />
              )}
              <VideoPlayer item={subsPlayer} onOpenChange={(open) => !open && setSubsPlayer(null)} />
            </section>
          )}
          {/* All / Channels / Playlist have no feed of their own — they filter
              search results. Show a friendly hint when picked outside search. */}
          {!["long", "short", "live", "subscriptions", "following"].includes(videoType) && (
            <div className="py-16 text-center">
              <p className="text-sm text-muted-foreground">
                All, Channels and Playlist tabs filter search results. Type a
                search to use them here.
              </p>
            </div>
          )}
        </>
          )}
        </div>
      </div>

      <AddVideoDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
