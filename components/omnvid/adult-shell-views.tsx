"use client";

/**
 * Adult Mode — shell views.
 *
 * These render the SAME framework as normal mode (sidebar + top bar + tabs +
 * feed grid + search + player) but serve ADULT content. When Adult Mode is
 * enabled and unlocked, AppShell shows these in the normal tab slots instead
 * of a separate full-screen panel, so the user sees the familiar OmniVid
 * layout — only the content sources and category taggings differ.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  ExternalLink,
  EyeOff,
  Film,
  Flame,
  Link2,
  Lock,
  Play,
  Search,
  ShieldCheck,
  ShieldX,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useAdultFeed, useAdultSearch } from "@/hooks/use-adult-feed";
import {
  disableAdultMode,
  getAdultStatus,
  lockAdultMode,
  verifyAdultPin,
  type AdultStatus,
} from "@/lib/adult-mode";
import { ADULT_CATEGORIES, adultCategoryById } from "@/lib/adult-categories";
import {
  adultSiteById,
  filterSitesByCategory,
  resolveVideoFromUrl,
  siteLink,
  validAdultSites,
  type AdultSite,
} from "@/lib/adult-sites";
import { nativeVideosToMediaItems } from "@/lib/native-videos";
import type { FeedFilter, MediaItem } from "@/lib/aggregator/types";
import { VideoCard } from "@/components/video-card";
import { VideoPlayer } from "@/components/video-player";
import { VideoActionsMenu } from "@/components/omnvid/video-actions-menu";
import {
  listSaved,
  listFollowed,
  recommendations,
} from "@/lib/library";

const SORT_OPTIONS: { value: FeedFilter; label: string; icon: LucideIcon }[] = [
  { value: "trending", label: "Top Picks", icon: TrendingUp },
  { value: "latest", label: "Latest", icon: Clock },
  { value: "popular", label: "Most Viewed", icon: Flame },
];

/* --------------------------- shared small components --------------------------- */

export function CategoryChips({
  category,
  onSelect,
}: {
  category: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
      {ADULT_CATEGORIES.map((cat) => {
        const active = category === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelect(cat.id)}
            aria-pressed={active}
            className={
              "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors " +
              (active
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-background text-muted-foreground hover:text-foreground")
            }
          >
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: cat.color }}
              aria-hidden="true"
            />
            {cat.label}
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------------- Feed tab ---------------------------------- */

export function AdultFeedTab() {
  const { activeProfile } = useOmnvid();
  const [sort, setSort] = useState<FeedFilter>("trending");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [playing, setPlaying] = useState<MediaItem | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);

  const feed = useAdultFeed(sort, category);
  const search = useAdultSearch(query);

  const searching = query.trim().length >= 2;
  // Merge Spectrum (adult-mode uploaded) videos into the feed/search so they
  // appear as an independent provider alongside the adult sites.
  const nativeItems = useMemo(
    () => nativeVideosToMediaItems(activeProfile.id, "adult"),
    [activeProfile.id, feed.data?.fetchedAt, search.data?.fetchedAt],
  );
  const allItems = useMemo(
    () => [...nativeItems, ...(searching ? search.data?.items ?? [] : feed.data?.items ?? [])],
    [nativeItems, searching, search.data?.items, feed.data?.items],
  );

  const items = useMemo(() => {
    if (category === "all") return allItems;
    return allItems.filter((item) =>
      (adultSiteById(item.platformId)?.categories ?? []).includes(category),
    );
  }, [allItems, category]);

  const sources = searching ? search.data?.sources : feed.data?.sources;

  const playFromUrl = () => {
    setUrlError(null);
    const item = resolveVideoFromUrl(urlInput);
    if (!item) {
      setUrlError("Couldn't recognise that URL. Paste a video page URL from a configured site.");
      return;
    }
    setPlaying(item);
    setUrlInput("");
  };

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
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

      <CategoryChips category={category} onSelect={setCategory} />

      {/* Play a video directly from a URL */}
      <div className="rounded-lg border border-border bg-background p-3">
        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground">
          <Play className="size-3.5" aria-hidden="true" />
          Play a video by URL
        </label>
        <div className="flex gap-2">
          <Input
            value={urlInput}
            onChange={(event) => setUrlInput(event.target.value)}
            placeholder="https://… video page URL from a configured site"
            aria-label="Video URL"
            className="h-10"
            onKeyDown={(event) => event.key === "Enter" && playFromUrl()}
          />
          <Button onClick={playFromUrl} disabled={!urlInput.trim()}>
            Play
          </Button>
        </div>
        {urlError && <p className="mt-1.5 text-xs text-destructive">{urlError}</p>}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search adult videos"
          aria-label="Search adult videos"
          className="h-10 pl-9"
        />
      </div>

      {sources && sources.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {sources.filter((s) => s.state === "ok").length} of {sources.length} sources loaded
          {searching ? ` · searching "${query}"` : ""}.
        </p>
      )}
      {feed.error && <p className="text-xs text-destructive">{feed.error.message}</p>}

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
          <Film className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">
            {searching ? "No videos found" : "No videos loaded yet"}
          </p>
          <p className="max-w-md text-xs text-muted-foreground">
            {searching
              ? "Try a different search term or a different category."
              : "Feeds load on demand from each site. If a site can't be reached or blocks access, use " +
                "“Play a video by URL” above to play a specific video directly, or browse a site from the Platforms tab."}
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <li key={item.id}>
              <VideoCard item={item} onPlay={setPlaying} compact />
            </li>
          ))}
        </ul>
      )}

      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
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
  const spectrumVisible =
    (category === "all" || (sites.find((s) => s.id === "spectrum")?.categories ?? []).includes(category)) &&
    (query.trim() === "" || "spectrum".includes(query.trim().toLowerCase()));
  const externalSites = sites.filter((site) => site.id !== "spectrum");
  const byCategory = filterSitesByCategory(externalSites, category);
  const filtered = query.trim()
    ? byCategory.filter((site) => site.name.toLowerCase().includes(query.trim().toLowerCase()))
    : byCategory;

  return (
    <div className="flex flex-col gap-4 p-4 lg:p-6">
      <CategoryChips category={category} onSelect={setCategory} />

      <div className="relative max-w-md">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search sites"
          aria-label="Search adult sites"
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
                Your uploaded adult-mode videos · {spectrumUploads.length} {spectrumUploads.length === 1 ? "video" : "videos"}
              </p>
            </div>
          </div>
          {spectrumUploads.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No adult-mode uploads yet. Upload from the My Videos tab while in Adult Mode.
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
            ? `No sites in the “${ADULT_CATEGORIES.find((c) => c.id === category)?.label ?? category}” category.`
            : `No sites match "${query}".`}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((site) => (
            <SiteCard key={site.id} site={site} query={query} />
          ))}
        </ul>
      )}
      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
    </div>
  );
}

function SiteCard({ site, query }: { site: AdultSite; query: string }) {
  const href = siteLink(site, query);
  const cats = (site.categories ?? [])
    .map((id) => adultCategoryById(id))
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
              {cat.label}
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
  const { activeProfile, refresh } = useOmnvid();

  const [sort, setSort] = useState<FeedFilter>("trending");
  const [category, setCategory] = useState("all");
  const [playing, setPlaying] = useState<MediaItem | null>(null);

  const feed = useAdultFeed(sort, category);

  const saved = listSaved(activeProfile.id);
  const followed = listFollowed(activeProfile.id);
  const recommended = useMemo<MediaItem[]>(
    () => recommendations(activeProfile.id, feed.data?.items ?? [], followed),
    [feed.data?.items, followed, activeProfile.id, sort],
  );

  // Merge Spectrum (adult-mode uploaded) videos into the feed so they appear
  // as an independent provider alongside the adult sites.
  const nativeItems = useMemo(
    () => nativeVideosToMediaItems(activeProfile.id, "adult"),
    [activeProfile.id, feed.data?.fetchedAt],
  );
  const allItems = useMemo(
    () => [...nativeItems, ...(feed.data?.items ?? [])],
    [nativeItems, feed.data?.items],
  );
  const items = useMemo(() => {
    if (category === "all") return allItems;
    return allItems.filter((item) =>
      (adultSiteById(item.platformId)?.categories ?? []).includes(category),
    );
  }, [allItems, category]);

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      {/* Workspace header */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-card/40 p-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: "#ec4899" }}
              aria-hidden="true"
            />
            <h2 className="text-xl font-bold text-foreground">Adult Mode</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
              <ShieldCheck className="size-3" /> Adult Mode
            </span>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">
            A dedicated, profile-scoped adult content directory across the whole app.
          </p>
        </div>
      </div>

      {/* Adult category chips */}
      <div className="flex flex-col gap-2">
        <div className="text-xs font-medium text-muted-foreground">Categories</div>
        <CategoryChips category={category} onSelect={setCategory} />
      </div>

      {/* Sort */}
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

      {/* Recommended platforms — Spectrum (the in-app adult-mode platform)
          is always included first so users can see their own platform. */}
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Recommended platforms</h3>
        <div className="flex flex-wrap gap-2">
          <a
            href="#"
            onClick={(e) => { e.preventDefault(); setCategory("all"); }}
            className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold"
            style={{ borderColor: "#E11D4855", backgroundColor: "#E11D4818", color: "#E11D48" }}
          >
            <span className="size-2 rounded-full" style={{ backgroundColor: "#E11D48" }} aria-hidden="true" />
            Spectrum
          </a>
          {validAdultSites()
            .filter((site) => site.kind === "video" && site.id !== "spectrum")
            .slice(0, 6)
            .map((site) => (
              <a
                key={site.id}
                href={site.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-lg border border-border bg-card/40 px-3 py-1.5 text-xs hover:bg-accent"
              >
                <span className="size-2 rounded-full" style={{ backgroundColor: "#ef4444" }} aria-hidden="true" />
                {site.name}
              </a>
            ))}
        </div>
      </section>

      {/* Feed */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Adult feed</h3>
          {feed.isLoading && <span className="text-xs text-muted-foreground">Loading…</span>}
        </div>
        {feed.error && (
          <p className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
            Feed error: {feed.error.message}
          </p>
        )}
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
            <Film className="size-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">No videos loaded yet</p>
            <p className="max-w-md text-xs text-muted-foreground">
              Feeds load on demand from each adult site. Browse the Platforms tab or play a video by
              URL if a site is unreachable.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <li key={item.id}>
                <VideoCard item={item} onPlay={setPlaying} compact
                  actions={<VideoActionsMenu profile={activeProfile} item={item} onChange={refresh} />}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Saved + recommended */}
      {saved.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">Saved in this profile</h3>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {saved.map((item) => (
              <li key={item.id}>
                <VideoCard
                  item={{
                    id: item.id,
                    platformId: item.platformId,
                    title: item.title,
                    creator: item.creator,
                    url: item.url,
                    thumbnail: item.thumbnail,
                    isLive: false,
                    kind: "long",
                  }}
                  onPlay={setPlaying}
                  compact
                  actions={<VideoActionsMenu profile={activeProfile} item={{ id: item.id, platformId: item.platformId, title: item.title, creator: item.creator, url: item.url, thumbnail: item.thumbnail, isLive: false, kind: "long" }} onChange={refresh} />}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {recommended.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">Recommended for you</h3>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {recommended.map((item) => (
              <li key={item.id}>
                <VideoCard
                  item={item}
                  onPlay={setPlaying}
                  compact
                  actions={<VideoActionsMenu profile={activeProfile} item={item} onChange={refresh} />}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <VideoPlayer item={playing} onOpenChange={(open) => !open && setPlaying(null)} />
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

  const handleTurnOff = () => {
    if (
      !window.confirm(
        "Turn off Adult Mode? Your date of birth and PIN are kept, so you can re-enable with your PIN anytime.",
      )
    )
      return;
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
          <h2 className="text-lg font-semibold text-foreground">Adult Mode is locked</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Adult Mode uses the same OmniVid layout you're used to — enter your PIN to unlock it for
            30 minutes and browse adult content in the familiar framework.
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
          Turn off Adult Mode
        </button>
      </div>

      {!status.eligible && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldX className="size-3.5" /> Adult Mode is only available to adult (non-child) profiles.
        </p>
      )}
    </div>
  );
}
