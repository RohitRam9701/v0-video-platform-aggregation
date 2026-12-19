"use client";

/**
 * Unrestricted Mode — shell views.
 *
 * These render the SAME framework as normal mode (sidebar + top bar + tabs +
 * feed grid + search + player) but serve broader Unrestricted content. When Unrestricted Mode is
 * enabled and unlocked, AppShell shows these in the normal tab slots instead
 * of a separate full-screen panel, so the user sees the familiar OmniVid
 * layout — only the content sources and category taggings differ.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  Clapperboard,
  Clock,
  ExternalLink,
  EyeOff,
  Film,
  Flame,
  Link2,
  Lock,
  Play,
  Radio,
  RefreshCw,
  Globe,
  Search,
  Sparkles,
  ShieldCheck,
  ShieldX,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { appConfirm } from "@/components/omnvid/app-dialog-provider";
import { Input } from "@/components/ui/input";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useAdultFeed, useAdultSearch } from "@/hooks/use-adult-feed";
import { UnrestrictedCategoryNavigation } from "@/components/omnvid/unrestricted-category-navigation";
import {
  disableAdultMode,
  getAdultStatus,
  lockAdultMode,
  verifyAdultPin,
  type AdultStatus,
} from "@/lib/adult-mode";
import { ADULT_CATEGORIES, ADULT_CATEGORY_ALL, adultCategoryById, adultSubcategoryById, adultParentOfSubcategory } from "@/lib/adult-categories";
import {
  adultSiteById,
  filterSitesByCategory,
  siteLink,
  validAdultSites,
  type AdultSite,
} from "@/lib/adult-sites";
import { nativeVideosToMediaItems } from "@/lib/native-videos";
import type { MediaItem } from "@/lib/aggregator/types";
import { VideoCard } from "@/components/video-card";
import { VideoPlayer } from "@/components/video-player";
import { StatusStrip } from "@/components/omnvid/status-strip";
import { GoLiveButton } from "@/components/omnvid/go-live-dialog";
import { cn } from "@/lib/utils";
import { listFollowed, listFollowedChannels, recommendations, toggleFollowPlatform } from "@/lib/library";
import { isChannelBlocked } from "@/lib/channel-moderation";
import { platformById } from "@/lib/platforms";
import { GLOBAL_CODE } from "@/lib/countries";
import { PlatformsTab } from "@/components/platforms-tab";
import type { Platform } from "@/lib/platforms";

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

/** The video types shown under the Adult Browse tab's navigation bar —
    same framework as the normal Browse tab. Subscriptions sits beside Live
    videos and surfaces content from the platforms the profile follows. */
const VIDEO_TYPES: { value: "all" | "long" | "short" | "live" | "subscriptions" | "following"; label: string; icon: LucideIcon }[] = [
  { value: "all", label: "All videos", icon: Film },
  { value: "long", label: "Long videos", icon: Clapperboard },
  { value: "short", label: "Short videos", icon: Play },
  { value: "live", label: "Live videos", icon: Radio },
  { value: "subscriptions", label: "Subscriptions", icon: Bell },
  { value: "following", label: "Following", icon: Users },
];

/** Categorization under Long videos: General, Podcast, Courses and Movies (same as normal mode). */
type LongSubFilter = "all" | "music" | "albums" | "podcasts" | "courses" | "movies" | "news" | "custom";
const LONG_SUB_FILTERS: { value: LongSubFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "music", label: "Music" },
  { value: "albums", label: "Albums" },
  { value: "podcasts", label: "Podcasts" },
  { value: "courses", label: "Courses" },
  { value: "movies", label: "Movies" },
  { value: "news", label: "News" },
  { value: "custom", label: "Custom" },
];

const MUSIC_KEYWORDS = ["music", "song", "audio", "track", "singer"];
const ALBUM_KEYWORDS = ["album", "discography", "music collection"];
const PODCAST_KEYWORDS = ["podcast", "audio", "talk show", "interview show"];
const NEWS_KEYWORDS = ["news", "breaking", "headline", "report"];
const COURSE_KEYWORDS = ["course", "tutorial", "lesson", "learn", "masterclass", "guide"];
const MOVIE_KEYWORDS = ["movie", "film", "full movie", "cinema", "feature film", "watch movie"];
const REEL_KEYWORDS = ["reel", "reels"];

function matchesKeywords(item: MediaItem, keywords: string[]): boolean {
  const haystack = `${item.title} ${item.creator} ${(item.tags ?? []).join(" ")}`.toLowerCase();
  return keywords.some((kw) => haystack.includes(kw));
}

/* --------------------------- shared small components --------------------------- */

/** Resolves a category or subcategory id to a display label. */
function adultFilterLabel(id: string): string {
  if (!id || id === ADULT_CATEGORY_ALL) return "All";
  const sub = adultSubcategoryById(id);
  if (sub) return sub.name;
  const cat = adultCategoryById(id);
  return cat?.name ?? id;
}

/** Renders the adult category taxonomy as a two-level chip tree — top-level
    category chips, with the selected top-level's subcategories beneath them.
    Mirrors the normal mode's hierarchical category browse. */
export function CategoryChips({
  category,
  onSelect,
}: {
  category: string;
  onSelect: (id: string) => void;
}) {
  const activeParent = adultParentOfSubcategory(category)?.id ?? (adultCategoryById(category)?.id ?? null);
  const subs = activeParent ? adultCategoryById(activeParent)?.subcategories ?? [] : [];
  const parentColor = activeParent ? adultCategoryById(activeParent)?.color ?? "#888" : "#888";

  return (
    <div className="mb-4 flex flex-col gap-2" role="group" aria-label="Filter by category">
      {/* Top-level categories */}
      <div className="flex flex-wrap gap-1.5">
        {[ADULT_CATEGORY_ALL, ...ADULT_CATEGORIES.map((c) => c.id)].map((id) => {
          const active = category === id;
          const label = id === ADULT_CATEGORY_ALL ? "All" : adultCategoryById(id)?.name ?? id;
          const color = id === ADULT_CATEGORY_ALL ? "#888" : adultCategoryById(id)?.color ?? "#888";
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-pressed={active}
              className={
                "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors " +
                (active
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-border bg-background text-muted-foreground hover:text-foreground")
              }
            >
              <span
                className="size-1.5 rounded-full"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              {label}
            </button>
          );
        })}
      </div>
      {/* Subcategories of the active top-level (or of the parent of a selected subcategory) */}
      {subs.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pl-1.5">
          {subs.map((sub) => {
            const active = category === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelect(sub.id)}
                aria-pressed={active}
                className={
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors " +
                  (active
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-border bg-background text-muted-foreground hover:text-foreground")
                }
              >
                <span
                  className="size-1 rounded-full"
                  style={{ backgroundColor: parentColor }}
                  aria-hidden="true"
                />
                {sub.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* -------------------------------- Platforms tab ------------------------------ */

export function AdultPlatformsTab() {
  const { activeProfile } = useOmnvid();
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [playing, setPlaying] = useState<MediaItem | null>(null);

  const sites = validAdultSites();
  // Spectrum is the in-app adult-mode platform; show its uploads as a
  // provider section and exclude it from the external-site list.
  const spectrumUploads = nativeVideosToMediaItems(activeProfile.id, "adult");
  const spectrumSite = sites.find((s) => s.id === "spectrum");
  const spectrumVisible =
    (category === "all" ||
      (spectrumSite ? filterSitesByCategory([spectrumSite], category).length > 0 : false)) &&
    (query.trim() === "" || "spectrum".includes(query.trim().toLowerCase()));
  const externalSites = sites.filter((site) => site.id !== "spectrum");
  const byCategory = filterSitesByCategory(externalSites, category);
  const filtered = query.trim()
    ? byCategory.filter((site) => site.name.toLowerCase().includes(query.trim().toLowerCase()))
    : byCategory;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto p-4 lg:p-6">
        <CategoryChips category={category} onSelect={setCategory} />

      <div className="relative max-w-md">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search sites"
          aria-label="Search additional sources"
          className="h-10 pl-9"
        />
      </div>

      {spectrumVisible && (
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-card/40 p-4">
          <div className="flex items-center gap-2">
            <span
              className="flex size-8 items-center justify-center rounded-lg text-xs font-bold"
              style={{ backgroundColor: "#E11D4826", color: "#E11D48" }}
              aria-hidden="true"
            >
              SP
            </span>
            <div className="flex flex-col">
              <h3 className="text-sm font-semibold text-foreground">Spectrum</h3>
              <p className="text-xs text-muted-foreground">
                Your uploaded Unrestricted videos · {spectrumUploads.length} {spectrumUploads.length === 1 ? "video" : "videos"}
              </p>
            </div>
          </div>
          {spectrumUploads.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No Unrestricted uploads yet. Upload from the My Videos tab while in Unrestricted Mode.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {spectrumUploads.map((item) => (
                <li key={item.id}>
                  <VideoCard item={item} onPlay={setPlaying} compact />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {sites.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
          <p className="text-sm font-medium text-foreground">No sites configured</p>
          <p className="max-w-md text-xs text-muted-foreground">
            Edit <code className="rounded bg-muted px-1">lib/adult-sites.ts</code> to add entries.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {category !== "all"
            ? `No sites in the “${adultFilterLabel(category)}” category.`
            : `No sites match "${query}".`}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((site) => (
            <SiteCard key={site.id} site={site} query={query} />
          ))}
        </ul>
      )}
      </div>
      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}

function SiteCard({ site, query }: { site: AdultSite; query: string }) {
  const href = siteLink(site, query);
  const cats = (site.categories ?? [])
    .map((id) => {
      const sub = adultSubcategoryById(id);
      if (!sub) return null;
      const parent = adultParentOfSubcategory(id);
      return { id: sub.id, name: sub.name, color: parent?.color ?? "#888" };
    })
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const hasVideo = site.kind === "video" && site.embedUrl;
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
      <div className="flex items-center gap-2">
        <span
          className="size-2 rounded-full"
          style={{ backgroundColor: hasVideo ? "#22c55e" : "#destructive" }}
          aria-hidden="true"
        />
        <span className="truncate text-sm font-medium text-foreground">{site.name}</span>
      </div>
      {cats.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {cats.map((cat) => (
            <span
              key={cat.id}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
            >
              <span className="size-1 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden="true" />
              {cat.name}
            </span>
          ))}
        </div>
      )}
      <p className="truncate text-xs text-muted-foreground">{site.url}</p>
      <Button asChild size="sm" variant="outline" className="mt-1 justify-start gap-1.5">
        <a href={href} target="_blank" rel="noopener noreferrer">
          {hasVideo ? "Browse site" : "Open site"}
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </Button>
    </li>
  );
}

/* -------------------------------- Workspace tab ------------------------------ */

export function AdultWorkspaceTab() {
  const { activeProfile, adultCategory, setAdultCategory, refresh, country, globalPopular, setGlobalPopular } = useOmnvid();
  const [sort, setSort] = useState<SortOption>("trending");
  const [videoType, setVideoType] = useState<"all" | "long" | "short" | "live" | "subscriptions" | "following">("all");
  const [longSub, setLongSub] = useState<LongSubFilter>("all");
  const [shortTab, setShortTab] = useState<"my-clips" | "reels" | "shorts">("shorts");
  const [playing, setPlaying] = useState<MediaItem | null>(null);
  const [categoryQuery, setCategoryQuery] = useState("");
  const [pricing, setPricing] = useState<"all" | "free" | "paid">("all");
  const [customMediaKeyword, setCustomMediaKeyword] = useState("");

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

  const activeCat = (() => {
    if (!adultCategory || adultCategory === "all") {
      return { id: "all", label: "All", color: "#888" };
    }
    const cat = adultCategoryById(adultCategory);
    if (cat) return { id: cat.id, label: cat.name, color: cat.color };
    const parent = adultParentOfSubcategory(adultCategory);
    const sub = adultSubcategoryById(adultCategory);
    return { id: adultCategory, label: sub?.name ?? (adultCategory.startsWith("custom-") ? categoryQuery || "Custom category" : adultCategory), color: parent?.color ?? "#888" };
  })();

  // Per-type Unrestricted feeds. Long draws from the trending feed; Short/Live use
  // their own content feeds — mirroring the normal Browse tab.
  const longFeed = useAdultFeed("trending", adultCategory, country);
  const shortsFeed = useAdultFeed("shorts", adultCategory, country);
  const liveFeed = useAdultFeed("live", adultCategory, country);
  const globalFeed = useAdultFeed("trending", undefined, GLOBAL_CODE, globalPopular && country !== GLOBAL_CODE);
  const categorySearch = useAdultSearch(categoryQuery, categoryQuery.trim().length >= 2, country);

  // Merge Spectrum (adult-mode uploaded) videos into the long feed so they
  // appear as an independent provider alongside the additional sources.
  const nativeItems = useMemo(
    () => nativeVideosToMediaItems(activeProfile.id, "adult"),
    [activeProfile.id, longFeed.data?.fetchedAt],
  );

  const categoryTokens = categoryQuery.toLowerCase().split(/\\s+/).filter((token) => token.length > 3);
  const nativeCategoryItems = useMemo(() => nativeItems.filter((item) => {
    const haystack = `${item.title} ${item.creator} ${(item.tags ?? []).join(" ")}`.toLowerCase();
    return categoryTokens.length > 0 && categoryTokens.some((token) => haystack.includes(token));
  }), [nativeItems, categoryQuery]);
  const categoryResults = [...nativeCategoryItems, ...(categorySearch.data?.items ?? [])];
  const hasCategorySearch = categoryQuery.trim().length >= 2;
  const longRawItems = useMemo(
    () => hasCategorySearch ? categoryResults.filter((item) => item.kind !== "short" && !item.isLive) : [...nativeItems, ...(longFeed.data?.items ?? [])],
    [hasCategorySearch, categoryResults, nativeItems, longFeed.data],
  );
  const shortRawItems = useMemo(
    () => hasCategorySearch ? categoryResults.filter((item) => item.kind === "short") : shortsFeed.data?.items ?? [],
    [hasCategorySearch, categoryResults, shortsFeed.data],
  );
  const liveRawItems = useMemo(
    () => hasCategorySearch ? categoryResults.filter((item) => item.isLive) : liveFeed.data?.items ?? [],
    [hasCategorySearch, categoryResults, liveFeed.data],
  );
  const applyPricing = (items: MediaItem[]) => pricing === "all" ? items : items.filter((item) => pricing === "paid" ? item.pricing === "paid" : item.pricing !== "paid");

  const followed = listFollowed(activeProfile.id, "adult");

  // Recommendations for each video type, filtered to that type.
  const longRecs = useMemo<MediaItem[]>(
    () => recommendations(activeProfile.id, longRawItems, followed, "adult"),
    [longRawItems, followed, activeProfile.id],
  );
  const shortRecs = useMemo<MediaItem[]>(
    () => recommendations(activeProfile.id, shortRawItems, followed, "adult").filter((i) => i.kind === "short"),
    [shortRawItems, followed, activeProfile.id],
  );
  const liveRecs = useMemo<MediaItem[]>(
    () => recommendations(activeProfile.id, liveRawItems, followed, "adult").filter((i) => i.isLive),
    [liveRawItems, followed, activeProfile.id],
  );

  // The list shown for each video type: the recommendations when the
  // "Recommended" sort is selected, otherwise the feed items re-sorted by the
  // chosen sort — unified across Long, Short and Live.
  const showRecs = sort === "recommended";
  const longItems = useMemo(
    () => applyPricing(showRecs ? longRecs : sortByOption(longRawItems, sort)),
    [showRecs, longRecs, longRawItems, sort, pricing],
  );

  // Categorize the long-form list by General / Podcast / Courses / Movies.
  const longFiltered = useMemo(() => {
    if (longSub === "all") return longItems;
    let keywords: string[];
    if (longSub === "music") keywords = MUSIC_KEYWORDS;
    else if (longSub === "albums") keywords = ALBUM_KEYWORDS;
    else if (longSub === "podcasts") keywords = PODCAST_KEYWORDS;
    else if (longSub === "courses") keywords = COURSE_KEYWORDS;
    else if (longSub === "news") keywords = NEWS_KEYWORDS;
    else if (longSub === "custom") keywords = customMediaKeyword.trim() ? [customMediaKeyword.trim().toLowerCase()] : [];
    else keywords = MOVIE_KEYWORDS;
    return longItems.filter((item) => matchesKeywords(item, keywords));
  }, [longItems, longSub, customMediaKeyword]);

  // Short list for the active sub-tab: my-clips (uploads), reels, or shorts.
  const shortItems = useMemo(() => {
    if (showRecs) return applyPricing(shortRecs);
    if (shortTab === "my-clips") return applyPricing(sortByOption(nativeItems, sort));
    const reels = shortRawItems.filter((item) => matchesKeywords(item, REEL_KEYWORDS));
    if (shortTab === "reels") return applyPricing(sortByOption(reels, sort));
    return applyPricing(sortByOption(
      shortRawItems.filter((item) => !matchesKeywords(item, REEL_KEYWORDS)),
      sort,
    ));
  }, [showRecs, shortRecs, shortTab, nativeItems, shortRawItems, sort, pricing]);

  const liveItems = useMemo(
    () => applyPricing(showRecs ? liveRecs : sortByOption(liveRawItems, sort)),
    [showRecs, liveRecs, liveRawItems, sort, pricing],
  );

  // Subscriptions: content from the platforms this profile follows, drawn from
  // the adult long-form feed (uploads + trending) filtered to followed platforms.
  const followedSet = useMemo(() => new Set(followed), [followed]);
  const subscriptionsItems = useMemo(
    () => applyPricing(sortByOption(
      [...nativeItems, ...(longFeed.data?.items ?? [])].filter((item) => followedSet.has(item.platformId)),
      sort,
    )),
    [nativeItems, longFeed.data, followedSet, sort, pricing],
  );
  const followedChannels = listFollowedChannels(activeProfile.id, "adult");
  const allItems = useMemo(() => {
    const unique = new Map<string, MediaItem>();
    for (const item of [...longItems, ...shortItems, ...liveItems]) unique.set(item.id, item);
    let result = [...unique.values()];
    if (longSub !== "all") {
      const keywords = longSub === "music" ? MUSIC_KEYWORDS
        : longSub === "albums" ? ALBUM_KEYWORDS
        : longSub === "podcasts" ? PODCAST_KEYWORDS
        : longSub === "courses" ? COURSE_KEYWORDS
        : longSub === "movies" ? MOVIE_KEYWORDS
        : longSub === "news" ? NEWS_KEYWORDS
        : customMediaKeyword.trim() ? [customMediaKeyword.trim().toLowerCase()] : [];
      result = result.filter((item) => matchesKeywords(item, keywords));
    }
    return sortByOption(result, sort);
  }, [longItems, shortItems, liveItems, sort, longSub, customMediaKeyword]);
  const followingItems = useMemo(() => {
    const creators = new Set(followedChannels.map((name) => name.toLowerCase()));
    const unique = new Map<string, MediaItem>();
    for (const item of [...nativeItems, ...longRawItems, ...shortRawItems, ...liveRawItems]) {
      if (!isChannelBlocked(item.creator) && creators.has(item.creator.toLowerCase())) unique.set(item.id, item);
    }
    return sortByOption(applyPricing([...unique.values()]), sort);
  }, [followedChannels, nativeItems, longRawItems, shortRawItems, liveRawItems, sort, pricing]);

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <UnrestrictedCategoryNavigation onQueryChange={setCategoryQuery} />
        <div className="mx-auto w-full max-w-6xl p-4 lg:p-6">
          <div className="mb-3 flex items-center gap-2 border-b border-border pb-2">
            <span className="flex size-6 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600"><ShieldCheck className="size-3.5" /></span>
            <h2 className="text-sm font-semibold">Unrestricted Mode</h2>
            <span className="text-xs text-muted-foreground">Broader discovery and sources</span>
          </div>

          {/* Shared media-type and sorting controls, matching Normal Mode. */}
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
                  className={cn("gap-1.5", active && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700")}
                  aria-pressed={active}
                  onClick={() => setVideoType(type.value)}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {type.label}
                </Button>
              );
            })}
            <button
              type="button"
              onClick={() => setAdultCategory("all")}
              className={cn(
                "ml-auto rounded-md px-2 py-0.5 text-xs font-medium",
                adultCategory === "all" ? "bg-emerald-600/10 text-emerald-700 dark:text-emerald-400" : "text-muted-foreground hover:bg-accent",
              )}
            >
              {activeCat.label}
            </button>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-border pb-2" role="group" aria-label="Access filter">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Access</span>
            {(["all", "free", "paid"] as const).map((value) => (
              <Button key={value} type="button" size="sm" variant={pricing === value ? "default" : "outline"} className={cn("h-7 text-[10px]", pricing === value && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700")} aria-pressed={pricing === value} onClick={() => setPricing(value)}>
                {value === "all" ? "All" : value === "free" ? "Free" : "Paid"}
              </Button>
            ))}
            {hasCategorySearch && <span className="ml-auto text-[10px] text-muted-foreground">{categorySearch.isLoading ? "Searching classifications…" : `${categoryResults.length} classification matches`}</span>}
          </div>

          <div className="mb-2 flex flex-wrap items-center gap-2">
            {longSub === "custom" && (
              <Input
                value={customMediaKeyword}
                onChange={(event) => setCustomMediaKeyword(event.target.value)}
                placeholder="Enter a custom media keyword"
                aria-label="Custom media filter keyword"
                className="h-8 max-w-xs text-xs"
              />
            )}
            <Button type="button" size="sm" variant="outline" className="h-7 text-[10px]" onClick={() => {
              longFeed.refresh();
              shortsFeed.refresh();
              liveFeed.refresh();
            }}>
              <RefreshCw className="size-3" /> Refresh
            </Button>
            {country !== GLOBAL_CODE && (
              <Button type="button" size="sm" variant={globalPopular ? "default" : "outline"} className="h-7 text-[10px]" aria-pressed={globalPopular} onClick={() => setGlobalPopular(!globalPopular)}>
                <Globe className="size-3" /> Globally popular
              </Button>
            )}
          </div>
          {/* ---------- All videos ---------- */}
          {videoType === "all" && (
            <section className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">All videos</h3>
              {allItems.length === 0 ? <p className="py-8 text-center text-xs text-muted-foreground">No videos available for the current filters.</p> : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {allItems.map((item) => <li key={item.id}><VideoCard item={item} onPlay={setPlaying} compact /></li>)}
                </ul>
              )}
            </section>
          )}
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
                      className={cn("gap-1.5", active && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700")}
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
                  const Icon = option.icon;
                  return (
                    <Button
                      key={option.value}
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      className={cn("gap-1.5", active && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700")}
                      aria-pressed={active}
                      onClick={() => setSort(option.value)}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">
                    Unrestricted feed · {LONG_SUB_FILTERS.find((s) => s.value === longSub)?.label} · {activeCat.label}
                  </h3>
                  {longFeed.isLoading && <span className="text-xs text-muted-foreground">Loading…</span>}
                </div>
                {longFeed.error && (
                  <p className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
                    Feed error: {longFeed.error.message}
                  </p>
                )}
                {longItems.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
                    <Film className="size-6 text-muted-foreground" aria-hidden="true" />
                    <p className="text-sm font-medium text-foreground">No videos loaded yet</p>
                    <p className="max-w-md text-xs text-muted-foreground">
                      Feeds combine configured mainstream and additional sources. Use Master Player to resolve a public website URL, or browse a site from the Platforms tab.
                    </p>
                  </div>
                ) : (
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {longFiltered.map((item) => (
                      <li key={item.id}>
                        <VideoCard
                          item={item}
                          onPlay={setPlaying}
                          compact
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </div>

            </section>
          )}

          {/* ---------- Short videos ---------- */}
          {videoType === "short" && (
            <section className="flex flex-col gap-4">
              {/* Sub-tabs: My clips (your uploads) / Reels / Shorts */}
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Short video category">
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
                      className={cn("gap-1.5", active && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700")}
                      aria-pressed={active}
                      onClick={() => setShortTab(tab.value)}
                    >
                      {tab.label}
                    </Button>
                  );
                })}
              </div>

              {/* Sort bar — same Top Picks / Latest / Most Viewed / Recommended */}
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort short videos">
                {SORT_OPTIONS.map((option) => {
                  const active = sort === option.value;
                  const Icon = option.icon;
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
                      <Icon className="size-3.5" aria-hidden="true" />
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              {shortItems.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  {sort === "recommended"
                    ? "No recommended shorts right now."
                    : shortTab === "my-clips"
                      ? "You haven't uploaded any clips yet."
                      : "No shorts available right now."}
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {shortItems.map((item) => (
                    <li key={item.id}>
                      <VideoCard
                        item={item}
                        onPlay={setPlaying}
                        compact

                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* ---------- Live videos ---------- */}
          {videoType === "live" && (
            <section className="flex flex-col gap-4">
              {/* Sort bar — same Top Picks / Latest / Most Viewed / Recommended */}
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort live videos">
                {SORT_OPTIONS.map((option) => {
                  const active = sort === option.value;
                  const Icon = option.icon;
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
                      <Icon className="size-3.5" aria-hidden="true" />
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              {liveItems.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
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
                        onPlay={setPlaying}
                        compact

                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* ---------- Following channels ---------- */}
          {videoType === "following" && (
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Following</h3><GoLiveButton /></div>
              <StatusStrip audience="followers" />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Followed channels · {followedChannels.length}</span>
                {followedChannels.map((creator) => <span key={creator} className="rounded-md border border-border px-2 py-1 text-xs">{creator}</span>)}
              </div>
              {followingItems.length === 0 ? <p className="py-8 text-center text-xs text-muted-foreground">{followedChannels.length ? "No videos from followed channels are available in the current feeds." : "Follow channels from a video card to see their videos here."}</p> : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {followingItems.map((item) => <li key={item.id}><VideoCard item={item} onPlay={setPlaying} compact /></li>)}
                </ul>
              )}
            </section>
          )}
          {/* ---------- Subscriptions ---------- */}
          {videoType === "subscriptions" && (
            <section className="flex flex-col gap-4">
              {/* Followed platforms — chips with an unfollow toggle. */}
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
                          toggleFollowPlatform(activeProfile.id, platformId, "adult");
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
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort subscriptions">
                {SORT_OPTIONS.map((option) => {
                  const active = sort === option.value;
                  const Icon = option.icon;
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
                      <Icon className="size-3.5" aria-hidden="true" />
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              {subscriptionsItems.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  {followed.length === 0
                    ? "Follow platforms to see their videos here."
                    : "No videos from your subscriptions right now."}
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {subscriptionsItems.map((item) => (
                    <li key={item.id}>
                      <VideoCard
                        item={item}
                        onPlay={setPlaying}
                        compact

                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>

        {globalPopular && country !== GLOBAL_CODE && (
          <section className="mx-auto w-full max-w-6xl px-4 pb-6 lg:px-6">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Globe className="size-4" /> Globally popular
            </h3>
            {globalFeed.isLoading && <p className="text-xs text-muted-foreground">Loading global videos…</p>}
            {globalFeed.error && <p className="text-xs text-destructive">{globalFeed.error.message}</p>}
            {globalFeed.data?.items?.length ? (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {globalFeed.data.items.slice(0, 24).map((item) => (
                  <li key={item.id}><VideoCard item={item} onPlay={setPlaying} compact /></li>
                ))}
              </ul>
            ) : !globalFeed.isLoading ? (
              <p className="text-xs text-muted-foreground">No globally popular videos available right now.</p>
            ) : null}
          </section>
        )}
      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}


/* ---------------------- Unrestricted platforms directory --------------------- */

export function UnrestrictedPlatformsTab({
  country,
  setCountry,
  platform,
  onSelectPlatform,
}: {
  country: string;
  setCountry: (country: string) => void;
  platform: Platform | null;
  onSelectPlatform: (platform: Platform | null) => void;
}) {
  const [directory, setDirectory] = useState<"platforms" | "additional">("platforms");
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-2">
        <Button size="sm" variant={directory === "platforms" ? "default" : "outline"} className={cn(directory === "platforms" && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700")} onClick={() => setDirectory("platforms")}>All video platforms</Button>
        <Button size="sm" variant={directory === "additional" ? "default" : "outline"} className={cn(directory === "additional" && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700")} onClick={() => setDirectory("additional")}>Additional sources</Button>
      </div>
      {directory === "platforms" ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <PlatformsTab country={country} setCountry={setCountry} platform={platform} onSelectPlatform={onSelectPlatform} mode="adult" />
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-hidden">
          <AdultPlatformsTab />
        </div>
      )}
    </div>
  );
}

/* -------------------------------- Unlock screen ------------------------------ */

export function AdultUnlockScreen() {
  const { activeProfile } = useOmnvid();
  const profileId = activeProfile.id;
  const [status, setStatus] = useState<AdultStatus>(() => getAdultStatus(profileId));
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    setStatus(getAdultStatus(profileId));
    window.dispatchEvent(new Event("omnvid:adult-status-change"));
  }, [profileId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleUnlock = async () => {
    setError(null);
    setBusy(true);
    try {
      await verifyAdultPin(profileId, pin);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not unlock.");
    } finally {
      setBusy(false);
    }
  };

  const handleLock = () => {
    lockAdultMode(profileId);
    refresh();
  };

  const handleTurnOff = async () => {
    if (!await appConfirm("Turn off Unrestricted Mode? Your date of birth and PIN are kept, so you can re-enable with your PIN anytime.", "Turn off Unrestricted Mode")) return;
    disableAdultMode(profileId);
    refresh();
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10">
          <ShieldCheck className="size-7 text-primary" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-foreground">Unrestricted Mode is locked</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Unrestricted Mode uses the same OmniVid layout you're used to — enter your PIN to unlock it for
            30 minutes and browse Unrestricted content in the familiar framework.
          </p>
        </div>
      </div>

      <div className="w-full max-w-sm">
        <label className="mb-1.5 block text-xs font-medium text-foreground">PIN</label>
        <Input
          type="password"
          inputMode="numeric"
          placeholder="Enter PIN"
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
          className="h-10"
          onKeyDown={(event) => event.key === "Enter" && handleUnlock()}
        />
        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
        <div className="mt-4 flex gap-2">
          <Button onClick={handleUnlock} disabled={busy || !pin} className="flex-1">
            <Lock className="size-3.5" /> Unlock
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-muted-foreground">
        <button type="button" onClick={handleLock} className="hover:text-foreground">
          <EyeOff className="mr-1 inline size-3.5" /> Lock now
        </button>
        <span aria-hidden="true">·</span>
        <button type="button" onClick={handleTurnOff} className="hover:text-foreground">
          Turn off Unrestricted Mode
        </button>
      </div>

      {!status.eligible && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldX className="size-3.5" /> Unrestricted Mode is only available to adult (non-child) profiles.
        </p>
      )}
    </div>
  );
}
