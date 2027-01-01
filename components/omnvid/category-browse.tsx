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

import { useCallback, useEffect, useMemo, useState } from "react";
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
import { getProfileApiConfig, getActiveChannel, setProfileProviderDisabled } from "@/lib/profile-store";
import { useFeed, useSearchFeed } from "@/hooks/use-feed";
import { appPrompt } from "@/components/omnvid/app-dialog-provider";
import {
  recommendations,
  listFollowed,
  listFollowedChannels,
  toggleFollowPlatform,
} from "@/lib/library";
import { platformById, getPlatformType, type PlatformType } from "@/lib/platforms";
import { resolveCategory } from "@/lib/categories";
import { GLOBAL_CODE } from "@/lib/countries";
import {
  selectablePlatformsForScope,
} from "@/lib/country-platforms";
import { FeedGrid, StaticFeedGrid } from "@/components/feed-grid";
import { VideoCard } from "@/components/video-card";
import { VideoPlayer } from "@/components/video-player";
import { AddVideoDialog } from "@/components/omnvid/add-video-dialog";
import { StatusStrip } from "@/components/omnvid/status-strip";
import { GoLiveButton } from "@/components/omnvid/go-live-dialog";
import { CategoryNavigation, CategorySlider } from "@/components/omnvid/category-navigation";
import {
  SearchResults,
  type SearchVideoType,
  type PricingFilter,
  type SortOption,
} from "@/components/omnvid/search-view";
import type { MediaItem } from "@/lib/aggregator/types";
import type { AtlasVisionModel } from "@/lib/atlas-models";
import { AiResponsePanel } from "@/components/omnvid/ai-response-panel";
import { listNativeVideos, nativeVideosToMediaItems } from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";
import { cn } from "@/lib/utils";
import { isChannelBlocked } from "@/lib/channel-moderation";
import { matchesUploadDate, type UploadDateFilter } from "@/lib/video-date-filter";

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
  if (sort === "highly-rated") return [...items].sort((a, b) => (b.ratingAverage ?? -1) - (a.ratingAverage ?? -1) || (b.ratingCount ?? 0) - (a.ratingCount ?? 0));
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
type LongSubFilter = "all" | "music" | "albums" | "podcasts" | "courses" | "movies" | "news" | "gaming" | "custom";
const LONG_SUB_FILTERS: { value: LongSubFilter; label: string; icon: LucideIcon }[] = [
  { value: "all", label: "All", icon: LayoutGrid },
  { value: "music", label: "Music", icon: Music },
  { value: "albums", label: "Albums", icon: Disc3 },
  { value: "podcasts", label: "Podcasts", icon: Podcast },
  { value: "courses", label: "Courses", icon: GraduationCap },
  { value: "movies", label: "Movies", icon: Film },
  { value: "news", label: "News", icon: Newspaper },
  { value: "gaming", label: "Gaming", icon: Clapperboard },
];
const MEDIA_CATEGORY_KEYWORDS: Record<Exclude<LongSubFilter, "all" | "custom">, string[]> = {
  music: ["music", "song", "audio", "track", "singer"],
  albums: ["album", "discography", "music collection"],
  podcasts: ["podcast", "talk show", "interview show"],
  courses: ["course", "tutorial", "lesson", "learn", "masterclass", "guide"],
  movies: ["movie", "film", "full movie", "cinema", "feature film", "watch movie"],
  news: ["news", "breaking", "headline", "report"],
  gaming: ["gaming", "gameplay", "walkthrough", "esports", "video game"],
};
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
  aiSearch,
  globalPopular,
  setGlobalPopular,
  searchQuery = "",
  onClearSearch,
}: {
  onOpenAi?: () => void;
  aiSearch?: { query: string; model: AtlasVisionModel; imageData?: string; imageContext?: string; requestKey: number } | null;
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
  // Free / Paid filter (lives at the end of the media-category navigation bar).
  const [pricing, setPricing] = useState<PricingFilter>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [providerVersion, setProviderVersion] = useState(0);
  const [filterTab, setFilterTab] = useState<"type" | "media" | "access" | "discovery" | "date" | "features">("type");
  const [expandedNavigation, setExpandedNavigation] = useState({ filters: false, platforms: false });
  const [uploadDateFilter, setUploadDateFilter] = useState<UploadDateFilter>("all");
  const [customDateStart, setCustomDateStart] = useState("");
  const [customDateEnd, setCustomDateEnd] = useState("");
  const [featureFilters, setFeatureFilters] = useState<string[]>([]);
  const [platformTab, setPlatformTab] = useState<"all" | PlatformType>("all");
  const [moderationVersion, setModerationVersion] = useState(0);
  const [aiVideoResultSnapshot, setAiVideoResultSnapshot] = useState<{
    requestKey: number;
    items: MediaItem[];
    loading: boolean;
    error?: string;
  }>({ requestKey: 0, items: [], loading: true });

  const handleAiVideoResultsChange = useCallback((items: MediaItem[], loading: boolean, error?: string) => {
    setAiVideoResultSnapshot({
      requestKey: aiSearch?.requestKey ?? 0,
      items,
      loading,
      error,
    });
  }, [aiSearch?.requestKey]);

  const activeAiVideoResults = aiSearch && aiVideoResultSnapshot.requestKey === aiSearch.requestKey
    ? aiVideoResultSnapshot
    : { requestKey: aiSearch?.requestKey ?? 0, items: [] as MediaItem[], loading: true, error: undefined as string | undefined };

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
    pricing === "all" ? true : pricing === "paid" ? item.pricing === "paid" : item.pricing !== "paid";
  const byUploadDate = (item: MediaItem) =>
    matchesUploadDate(item.publishedAt, uploadDateFilter, customDateStart, customDateEnd);
  const invalidCustomDateRange = Boolean(
    customDateStart && customDateEnd && Date.parse(customDateEnd) < Date.parse(customDateStart),
  );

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
    window.dispatchEvent(new Event("omnvid:show-page-progress"));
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
  const followed = listFollowed(activeProfile.id, mode);
  const followedChannels = listFollowedChannels(activeProfile.id, mode);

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
      if (item && !isChannelBlocked(item.creator, mode) && !seen.has(item.id)) {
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
    () => (liveFeed.data?.items ?? []).filter((item) => !isChannelBlocked(item.creator, mode)),
    [liveFeed.data, moderationVersion],
  );

  // Recommendations for each video type, filtered to that type.
  const longRecs = useMemo<MediaItem[]>(
    () =>
      recommendations(activeProfile.id, longFeed.data?.items ?? [], followed, mode).filter(
        (item) => !item.isLive && item.kind !== "short",
      ),
    [longFeed.data?.items, followed, activeProfile.id, mode],
  );
  const shortRecs = useMemo<MediaItem[]>(
    () =>
      recommendations(activeProfile.id, shortRawItems, followed, mode).filter(
        (item) => item.kind === "short",
      ),
    [shortRawItems, followed, activeProfile.id, mode],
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
    const source = isCategorySearch
      ? sortByOption(categoryItems.filter((item) => !item.isLive && item.kind !== "short"), sort)
      : longItems;
    if (longSub === "all") return source.filter(byPricing).filter(byUploadDate);
    const keywords = longSub === "custom"
      ? (customMediaKeyword ? [customMediaKeyword.toLowerCase()] : [])
      : MEDIA_CATEGORY_KEYWORDS[longSub];
    return source.filter((item) => matchesKeywords(item, keywords)).filter(byPricing).filter(byUploadDate);
  }, [isCategorySearch, categoryItems, longItems, longSub, customMediaKeyword, pricing, sort, uploadDateFilter, customDateStart, customDateEnd]);

  // Show the complete short-video feed together.
  const shortItems = useMemo(() => {
    if (isCategorySearch) return sortByOption(
      categoryItems.filter((item) => item.kind === "short"),
      sort,
    ).filter((item) => !isChannelBlocked(item.creator, mode)).filter(byPricing).filter(byUploadDate);
    if (showRecs) return shortRecs.filter((item) => !isChannelBlocked(item.creator, mode)).filter(byPricing).filter(byUploadDate);
    return sortByOption(shortRawItems, sort).filter(byPricing).filter(byUploadDate);
  }, [isCategorySearch, categoryItems, showRecs, shortRecs, shortRawItems, sort, pricing, uploadDateFilter, customDateStart, customDateEnd]);

  const liveItems = useMemo(
    () => {
      const source = isCategorySearch ? sortByOption(categoryItems, sort) : (showRecs ? liveRecs : sortByOption(liveRawItems, sort));
      return source.filter((item) => item.isLive || item.kind === "live").filter(byPricing).filter(byUploadDate);
    },
    [isCategorySearch, categoryItems, showRecs, liveRecs, liveRawItems, sort, pricing, uploadDateFilter, customDateStart, customDateEnd],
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
    list = sortByOption(list, sort);
    if (longSub === "all") return list.filter(byPricing).filter(byUploadDate);
    const keywords = longSub === "custom"
      ? (customMediaKeyword ? [customMediaKeyword.toLowerCase()] : [])
      : MEDIA_CATEGORY_KEYWORDS[longSub];
    return list.filter((item) => matchesKeywords(item, keywords)).filter(byPricing).filter(byUploadDate);
  }, [isCategorySearch, categoryItems, longItems, shortItems, liveItems, longSub, customMediaKeyword, pricing, sort, uploadDateFilter, customDateStart, customDateEnd]);

  // Subscriptions: content from the platforms this profile follows. Built from
  // the long-form feed (uploads + trending) filtered to followed platform IDs.
  const followedSet = useMemo(() => new Set(followed), [followed]);
  const subscriptionsItems = useMemo(
    () => {
      if (isCategorySearch) {
        return sortByOption(
          categoryItems.filter((item) => followedSet.has(item.platformId)),
          sort,
        ).filter(byPricing).filter(byUploadDate);
      }
      return sortByOption(
        [...nativeItems, ...(longFeed.data?.items ?? [])].filter(
          (item) => followedSet.has(item.platformId),
        ),
        sort,
      ).filter(byPricing).filter(byUploadDate);
    },
    [isCategorySearch, categoryItems, nativeItems, longFeed.data, followedSet, sort, pricing, uploadDateFilter, customDateStart, customDateEnd],
  );
  const [subsPlayer, setSubsPlayer] = useState<MediaItem | null>(null);
  const followingItems = useMemo(() => {
    const creators = new Set(followedChannels.map(name => name.toLowerCase()));
    const unique = new Map<string, MediaItem>();
    for (const item of [...nativeItems, ...longRawItems, ...shortRawItems, ...liveRawItems]) {
      if (!isChannelBlocked(item.creator, mode) && creators.has(item.creator.toLowerCase())) unique.set(item.id, item);
    }
    return sortByOption([...unique.values()].filter(byPricing).filter(byUploadDate), sort);
  }, [followedChannels, nativeItems, longRawItems, shortRawItems, liveRawItems, sort, pricing, moderationVersion, uploadDateFilter, customDateStart, customDateEnd]);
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
  // Keep every in-scope provider visible. Each chip is an access toggle:
  // turning one OFF adds it to the profile deny-list and refreshes feed queries.
  const availablePlatforms = useMemo(() => {
    const list = [...countryPlatforms];
    if (globalPopular && country !== GLOBAL_CODE) {
      for (const platform of globalPlatforms) {
        if (!list.some((item) => item.id === platform.id)) list.push(platform);
      }
    }
    return list;
  }, [countryPlatforms, globalPlatforms, globalPopular, country]);

  const disabledProviders = useMemo(
    () => new Set(getProfileApiConfig(activeProfile.id).disabledProviders),
    [activeProfile.id, providerVersion],
  );
  const enabledPlatformCount = availablePlatforms.filter((platform) => !disabledProviders.has(platform.id)).length;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      {/* Category rail and its cascading levels share one floating surface. */}
      <div className="mx-3 mt-1 mb-2 overflow-hidden rounded-2xl border border-white/10 bg-background/45 shadow-lg shadow-black/15 backdrop-blur-2xl supports-[backdrop-filter]:bg-background/35">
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

      </div>

        {/* Main content */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="mx-auto w-full shrink-0 px-3 pt-0 lg:px-4">
            <div className="sticky top-0 z-40 flex flex-col gap-2 pt-0 pb-2">
              <section className="overflow-hidden rounded-2xl border border-white/10 bg-background/45 shadow-lg shadow-black/15 backdrop-blur-2xl supports-[backdrop-filter]:bg-background/35">
              <div className="flex min-h-10 items-center gap-2 px-3">
                <SlidersHorizontal className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="w-[104px] shrink-0 text-[11px] font-semibold">Manage video filters</span>
                <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Manage video filters">
                  {([{value:"type",label:"Video Type"},{value:"media",label:"Media Category"},{value:"access",label:"Video Access"},{value:"discovery",label:"Discovery"},{value:"date",label:"Upload Date"},{value:"features",label:"Features"}] as const).map(tab=><Button key={tab.value} type="button" size="sm" variant="ghost" className={cn("relative h-8 shrink-0 rounded-none border-b-2 px-2 text-[11px] transition-colors",filterTab===tab.value?"border-primary text-primary":"border-transparent text-muted-foreground hover:text-foreground") } role="tab" aria-selected={filterTab===tab.value} aria-expanded={expandedNavigation.filters} onClick={()=>{setFilterTab(tab.value);setExpandedNavigation(current=>({...current,filters:!(current.filters&&filterTab===tab.value)}));}}>{tab.label}</Button>)}
                </div>
              </div>
              {expandedNavigation.filters && <div className="border-t border-white/10 bg-background/20 px-3 py-2 backdrop-blur-xl">
                <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:thin]" role="tabpanel" aria-label={filterTab}>
                  {filterTab==="type" && VIDEO_TYPES.map(t=><Button key={t.value} type="button" size="sm" variant={videoType===t.value?"default":"outline"} className="h-7 shrink-0 px-2 text-[10px]" onClick={()=>setVideoType(t.value)}><t.icon className="size-3.5"/>{t.label==="All"?"All videos":t.label}</Button>)}
                  {filterTab==="media" && <>{LONG_SUB_FILTERS.map(x=><Button key={x.value} type="button" size="sm" variant={longSub===x.value?"default":"outline"} className="h-7 shrink-0 px-2 text-[10px]" onClick={()=>setLongSub(x.value)}>{x.label}</Button>)}<Button type="button" size="sm" variant={longSub==="custom"?"default":"outline"} className="h-7 shrink-0 px-2 text-[10px]" onClick={async()=>{const v=await appPrompt("Enter a keyword for your custom media filter.",customMediaKeyword,"Custom media filter");if(v?.trim()){setCustomMediaKeyword(v.trim());setLongSub("custom");}}}>Custom+</Button></>}
                  {filterTab==="access" && <><div className="flex items-center gap-1">{(["all","free","paid"] as const).map(v=><Button key={v} type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px]" variant={pricing===v?"default":"outline"} onClick={()=>setPricing(v)}>{v==="all"?"All":v==="free"?"Free":"Paid"}</Button>)}</div><span className="mx-1 h-5 w-px shrink-0 bg-border"/><Button type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px] opacity-45" variant="outline" disabled title="Rental entitlement and expiry tracking are not implemented yet">Rented</Button><Button type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px] opacity-45" variant="outline" disabled title="Purchase entitlement tracking is not implemented yet">Purchased</Button></>}
                  {filterTab==="discovery" && <>
                    <Button type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px]" variant={sort==="recommended"?"default":"outline"} onClick={()=>setSort("recommended")}>Recommended</Button>
                    <Button type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px]" variant={sort==="trending"?"default":"outline"} onClick={()=>setSort("trending")}>Top picks</Button>
                    <Button type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px]" variant={sort==="latest"?"default":"outline"} onClick={()=>setSort("latest")}>Latest</Button>
                    <Button type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px]" variant={sort==="popular"?"default":"outline"} onClick={()=>setSort("popular")}>Most viewed</Button>
                    <Button type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px]" variant={sort==="highly-rated"?"default":"outline"} onClick={()=>setSort("highly-rated")} title="Sort by available OmniVid ratings; videos without ratings appear last">Highly rated</Button>
                  </>}
                  {filterTab==="features" && (["4K","HD","Subtitles/CC","Creative Commons","360°","VR180","3D","HDR"] as const).map(x=><Button key={x} type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px]" variant={featureFilters.includes(x)?"default":"outline"} aria-pressed={featureFilters.includes(x)} onClick={()=>setFeatureFilters(current=>current.includes(x)?current.filter(v=>v!==x):[...current,x])}>{x}</Button>)}
                  {filterTab==="date" && <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    {([{value:"all",label:"Any time"},{value:"today",label:"Today"},{value:"week",label:"This week"},{value:"month",label:"This month"},{value:"year",label:"This year"}] as const).map(x=><Button key={x.value} type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px]" variant={uploadDateFilter===x.value?"default":"outline"} aria-pressed={uploadDateFilter===x.value} onClick={()=>setUploadDateFilter(x.value)}>{x.label}</Button>)}
                    <Button type="button" size="sm" className="h-7 shrink-0 px-2 text-[10px]" variant={uploadDateFilter==="custom"?"default":"outline"} aria-pressed={uploadDateFilter==="custom"} onClick={()=>setUploadDateFilter("custom")}>Custom range</Button>
                    {uploadDateFilter==="custom" && <div className="flex min-w-0 flex-wrap items-center gap-2 pl-1">
                      <label className="flex items-center gap-1 text-[10px] text-muted-foreground">From<input type="datetime-local" value={customDateStart} onChange={event=>setCustomDateStart(event.target.value)} className="h-7 min-w-0 rounded-md border border-input bg-background px-2 text-[10px] text-foreground"/></label>
                      <label className="flex items-center gap-1 text-[10px] text-muted-foreground">To<input type="datetime-local" value={customDateEnd} min={customDateStart||undefined} onChange={event=>setCustomDateEnd(event.target.value)} className="h-7 min-w-0 rounded-md border border-input bg-background px-2 text-[10px] text-foreground"/></label>
                      <Button type="button" size="sm" variant="ghost" className="h-7 text-[10px]" onClick={()=>{setCustomDateStart("");setCustomDateEnd("");setUploadDateFilter("all");}}>Clear</Button>
                      {invalidCustomDateRange && <span role="alert" className="text-[10px] text-destructive">End must be after start.</span>}
                    </div>}
                  </div>}
                </div>
              </div>}
                            </section>
              <section className="overflow-hidden rounded-2xl border border-white/10 bg-background/45 shadow-lg shadow-black/15 backdrop-blur-2xl supports-[backdrop-filter]:bg-background/35">
              <div className="flex min-h-10 items-center gap-2 px-3">
                <LayoutGrid className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="w-[104px] shrink-0 text-[11px] font-semibold">Selected platforms</span>
                <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Selected platform categories">
                  {([{value:"all",label:"All"},{value:"creator",label:"Video-sharing platforms"},{value:"ott",label:"OTT streaming services"},{value:"tv",label:"TV channels & broadcasters"},{value:"education",label:"Educational video platforms"},{value:"animation",label:"Animation platforms"}] as const).map(tab=>{const count=tab.value==="all"?availablePlatforms.length:availablePlatforms.filter(p=>getPlatformType({name:p.name})===tab.value).length;return <Button key={tab.value} type="button" size="sm" variant="ghost" className={cn("relative h-8 shrink-0 rounded-none border-b-2 px-2 text-[11px] transition-colors",expandedNavigation.platforms&&platformTab===tab.value?"border-primary text-primary":"border-transparent text-muted-foreground hover:text-foreground") } role="tab" aria-selected={platformTab===tab.value} aria-expanded={expandedNavigation.platforms} onClick={()=>{setPlatformTab(tab.value);setExpandedNavigation(current=>({...current,platforms:!(current.platforms&&platformTab===tab.value)}));}}>{tab.label}<span className="ml-1 text-[9px] text-muted-foreground">{count}</span></Button>;})}
                </div>
                <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[9px] tabular-nums">{enabledPlatformCount}/{availablePlatforms.length}</span>
              </div>
              {expandedNavigation.platforms && <div className="border-t border-white/10 bg-background/20 px-3 py-2 backdrop-blur-xl">
                <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:thin]" role="tabpanel" aria-label={platformTab==="all"?"All platforms":platformTab+" platforms"}>
                  {availablePlatforms.filter(p=>platformTab==="all"||getPlatformType({name:p.name})===platformTab).map(p=>{const on=!disabledProviders.has(p.id);return <button key={p.id} type="button" aria-pressed={on} title={on?`Turn off ${p.name}`:`Turn on ${p.name}`} onClick={()=>{setProfileProviderDisabled(activeProfile.id,p.id,on);setProviderVersion(v=>v+1);}} className={cn("flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-[10px] transition-colors",on?"border-primary/40 bg-primary/10":"border-border bg-muted/50 opacity-60")}><span className="size-1.5 rounded-full" style={{backgroundColor:p.color}} aria-hidden="true"/>{p.name}<span className="text-[9px]">{on?"On":"Off"}</span></button>;})}
                  {availablePlatforms.filter(p=>platformTab==="all"||getPlatformType({name:p.name})===platformTab).length===0 && <span className="px-1 py-2 text-[11px] text-muted-foreground">No platforms are available in this category for the selected region.</span>}
                </div>
              </div>}
              </section>
            </div>

          {/* One context line combines the media type, media-category filter,
              selected category details, and refresh control. */}
          <div className="mb-2 flex min-w-0 items-center gap-2 border-b border-border pb-2">
            <h3 className="min-w-0 flex-1 truncate text-[11px] font-semibold">
              {videoType === "all" ? "All videos" : VIDEO_TYPES.find((type) => type.value === videoType)?.label}
              {" · "}
              {longSub === "custom"
                ? (customMediaKeyword || "Custom filter")
                : LONG_SUB_FILTERS.find((filter) => filter.value === longSub)?.label}
              {" · "}
              {category?.name ?? "All subjects"}
              {activeSub ? ` · ${activeSub.name}` : ""}
              {activeTopic ? ` · ${activeTopic}` : ""}
              {activeSubTopic ? ` · ${activeSubTopic}` : ""}
            </h3>
            {isCategorySearch && categorySearch.isLoading && (
              <span role="status" className="shrink-0 text-[11px] text-muted-foreground">
                Searching…
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-auto h-7 shrink-0 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground"
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-label="Refresh feed"
              title="Refresh feed"
            >
              <RefreshCw className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
            </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="mx-auto w-full px-3 pb-3 lg:px-4 lg:pb-4">

          {/* Content: inline search results when searching, otherwise the feed
              (All / Channels / Playlist tabs only filter search results). */}
          {hasSearch ? (
            <>
              {!aiSearch && (
                <div className="mb-3 flex justify-end">
                  <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={onOpenAi}>
                    <Sparkles className="size-3.5" />Research with Atlas
                  </Button>
                </div>
              )}
              {aiSearch ? (
                <div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(270px,1fr)]">
                  <div className="min-w-0">
                    <SearchResults
                      query={searchQuery}
                      country={country}
                      activeProfile={activeProfile}
                      mode={mode}
                      filter={videoType}
                      pricing={pricing}
                      sort={sort}
                      videoColumns={3}
                      onVideoResultsChange={handleAiVideoResultsChange}
                      uploadDateFilter={uploadDateFilter}
                      customDateStart={customDateStart}
                      customDateEnd={customDateEnd}
                    />
                  </div>
                  <AiResponsePanel
                    query={aiSearch.query}
                    model={aiSearch.model}
                    imageData={aiSearch.imageData}
                    imageContext={aiSearch.imageContext}
                    requestKey={aiSearch.requestKey}
                    videoResults={activeAiVideoResults.items}
                    videosLoading={activeAiVideoResults.loading}
                    videoSearchError={activeAiVideoResults.error}
                  />
                </div>
              ) : (
                <SearchResults
                  query={searchQuery}
                  country={country}
                  activeProfile={activeProfile}
                  mode={mode}
                  filter={videoType}
                  pricing={pricing}
                  sort={sort}
                  uploadDateFilter={uploadDateFilter}
                  customDateStart={customDateStart}
                  customDateEnd={customDateEnd}
                />
              )}
            </>
          ) : (
            <>
          {/* ---------- All videos (default) ---------- */}
          {videoType === "all" && (
            <section className="flex flex-col gap-2">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-end">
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
                  filter={sort === "recommended" || sort === "highly-rated" ? "trending" : sort}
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
                <div className="flex items-center justify-end">
                  {isLoading && <span className="text-xs text-muted-foreground">Loading…</span>}
                </div>
                {(isCategorySearch ? categorySearch.error : error) && (
                  <p className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
                    {isCategorySearch ? "Search error" : "Feed error"}: {(isCategorySearch ? categorySearch.error : error)?.message}
                  </p>
                )}
                <FeedGrid
                  countryCode={country}
                  filter={sort === "recommended" || sort === "highly-rated" ? "trending" : sort}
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
              {/* Sort bar — same Top Picks / Latest / Most Viewed / Recommended as the other types */}

              {shortItems.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  {sort === "recommended" ? "No recommended short videos right now." : "No short videos available right now."}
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
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Following</h3>
                <GoLiveButton />
              </div>
              <StatusStrip audience="followers" />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Following & channel subscriptions · {followedChannels.length}</span>
                {followedChannels.map(creator => <span key={creator} className="rounded-md border border-border px-2 py-1 text-xs">{creator}</span>)}
              </div>
              <p className="text-[11px] text-muted-foreground">Channel follows and subscriptions made inside OmniVid appear here together. External account subscriptions appear only when a provider API returns them. The current YouTube API-key connection cannot read a user’s subscription list.</p>
              {followingItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">{followedChannels.length ? "No videos from followed channels are available in the current feeds." : "Follow channels from a video card to see their videos here."}</p>
              ) : <FeedGrid countryCode={country} filter={sort === "recommended" || sort === "highly-rated" ? "trending" : sort} items={followingItems} />}
              <VideoPlayer item={followingPlayer} onOpenChange={open => !open && setFollowingPlayer(null)} />
            </section>
          )}

          {/* ---------- Subscriptions ---------- */}
          {videoType === "subscriptions" && (
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Subscriptions</h3>
                <GoLiveButton />
              </div>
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
                          toggleFollowPlatform(activeProfile.id, platformId, mode);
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
                  filter={sort === "recommended" || sort === "highly-rated" ? "trending" : sort}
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
        </div>

      <AddVideoDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
