"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, Monitor, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FeedGrid } from "@/components/feed-grid";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { useSearchFeed } from "@/hooks/use-feed";
import { nativeVideosToMediaItems } from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";
import {
  categories,
  getAllPlatforms,
  readableColor,
  regions,
  type Platform,
  type PlatformCategory,
  type PlatformRegion,
} from "@/lib/platforms";
import { cn } from "@/lib/utils";

interface PlatformBrowserProps {
  platform: Platform | null;
  onSelectPlatform: (platform: Platform | null) => void;
  onOpenWebview: (platform: Platform) => void;
  country: string;
}

export function PlatformBrowser({ platform, onSelectPlatform, onOpenWebview, country }: PlatformBrowserProps) {
  const { activeProfile } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const prismItems = useMemo(
    () => nativeVideosToMediaItems(activeProfile.id, mode),
    [activeProfile.id, mode],
  );
  if (!platform) {
    return <PlatformDirectory onSelectPlatform={onSelectPlatform} />;
  }

  const backButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={() => onSelectPlatform(null)}
      aria-label="Back to all platforms"
    >
      <ArrowLeft className="size-4" />
    </Button>
  );

  // Prism is the in-app normal-mode platform: show the profile's uploaded
  // videos (normal mode) instead of opening an external site.
  if (platform.id === "prism") {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          {backButton}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-semibold text-foreground">{platform.name}</h2>
            <p className="truncate text-xs text-muted-foreground">
              Your uploaded videos · {prismItems.length} {prismItems.length === 1 ? "video" : "videos"}
            </p>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4 lg:p-6">
          <FeedGrid
            countryCode={country}
            filter="trending"
            items={prismItems}
          />
        </div>
      </div>
    );
  }

  if (platform.access === "link") {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">{backButton}</div>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <span
            className="flex size-16 items-center justify-center rounded-2xl text-lg font-bold"
            style={{ backgroundColor: `${platform.color}26`, color: readableColor(platform.color) }}
            aria-hidden="true"
          >
            {platform.icon}
          </span>
          <h2 className="text-lg font-semibold text-foreground">{platform.name}</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            {platform.description} {platform.accessNote}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button onClick={() => onOpenWebview(platform)} className="gap-2">
              <Monitor className="size-4" aria-hidden="true" />
              Open in mainframe
            </Button>
            <Button asChild variant="outline" className="gap-2">
              <a href={platform.url} target="_blank" rel="noopener noreferrer">
                Open on {platform.name}
                <ExternalLink className="size-4" aria-hidden="true" />
              </a>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PlatformApiView
      platform={platform}
      onSelectPlatform={onSelectPlatform}
      onOpenWebview={onOpenWebview}
      country={country}
    />
  );
}

/** Renders an API platform's in-app feed with a platform-scoped search bar.
 *  The search bar above the feed searches ONLY this platform — typing a query
 *  switches from the trending feed to platform-specific search results. */
function PlatformApiView({
  platform,
  onSelectPlatform,
  onOpenWebview,
  country,
}: {
  platform: Platform;
  onSelectPlatform: (platform: Platform | null) => void;
  onOpenWebview: (platform: Platform) => void;
  country: string;
}) {
  const backButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={() => onSelectPlatform(null)}
      aria-label="Back to all platforms"
    >
      <ArrowLeft className="size-4" />
    </Button>
  );

  const [query, setQuery] = useState("");
  const trimmed = query.trim();
  const hasQuery = trimmed.length >= 2;
  const { data, error, isLoading } = useSearchFeed(trimmed, country, platform.id);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        {backButton}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-foreground">{platform.name}</h2>
          <p className="truncate text-xs text-muted-foreground">{platform.accessNote}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => onOpenWebview(platform)}
          >
            <Monitor className="size-3.5" aria-hidden="true" />
            Open in mainframe
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a href={platform.url} target="_blank" rel="noopener noreferrer">
              Open site
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </Button>
        </div>
      </div>

      {/* Platform-scoped search bar — searches ONLY this platform. */}
      <div className="border-b border-border bg-card/40 px-4 py-2">
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            aria-label={`Search ${platform.name}`}
            placeholder={`Search ${platform.name}…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-8 pl-8 pr-8 text-xs"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <div className="p-4 lg:p-6">
          {hasQuery ? (
            <PlatformSearchResults
              query={trimmed}
              platformName={platform.name}
              data={data}
              error={error}
              isLoading={isLoading}
            />
          ) : (
            <FeedGrid key={platform.id} countryCode={country} filter="trending" platformId={platform.id} />
          )}
        </div>
      </div>
    </div>
  );
}

/** Inline search results for a single platform, rendered in the same grid. */
function PlatformSearchResults({
  query,
  platformName,
  data,
  error,
  isLoading,
}: {
  query: string;
  platformName: string;
  data: ReturnType<typeof useSearchFeed>["data"];
  error: ReturnType<typeof useSearchFeed>["error"];
  isLoading: boolean;
}) {
  if (error) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-destructive">Search failed: {error.message}</p>
      </div>
    );
  }
  if (isLoading && !data) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="aspect-video w-full animate-pulse bg-muted" />
            <div className="space-y-2 p-3">
              <div className="h-4 w-full animate-pulse bg-muted" />
              <div className="h-3 w-2/3 animate-pulse bg-muted" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  const items = data?.items ?? [];
  if (items.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-muted-foreground">
          No results for "{query}" on {platformName}.
        </p>
      </div>
    );
  }
  return (
    <>
      <p className="mb-3 text-xs text-muted-foreground">
        {items.length} result{items.length > 1 ? "s" : ""} on {platformName} · click a result to play in place
      </p>
      <FeedGrid countryCode={data?.country ?? "WORLD"} filter="trending" items={items} platformId={undefined} />
    </>
  );
}

interface PlatformDirectoryProps {
  onSelectPlatform: (platform: Platform) => void;
}

function PlatformDirectory({ onSelectPlatform }: PlatformDirectoryProps) {
  const [category, setCategory] = useState<PlatformCategory>("all");
  const [region, setRegion] = useState<PlatformRegion | "all">("all");

  const allPlatforms = getAllPlatforms();
  const visible = allPlatforms.filter(
    (platform) =>
      (category === "all" || platform.category.includes(category)) &&
      (region === "all" || platform.region === region),
  );
  const apiCount = visible.filter((platform) => platform.access === "api").length;
  const discoveredCount = visible.filter((platform) => platform.id.startsWith("disc_")).length;

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 border-b border-border px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={category === option.value ? "default" : "outline"}
              className="h-7 text-xs"
              aria-pressed={category === option.value}
              onClick={() => setCategory(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={region === "all" ? "secondary" : "ghost"}
            className="h-7 text-xs"
            aria-pressed={region === "all"}
            onClick={() => setRegion("all")}
          >
            All regions
          </Button>
          {regions.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={region === option.value ? "secondary" : "ghost"}
              className="h-7 text-xs"
              aria-pressed={region === option.value}
              onClick={() => setRegion(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-4">
        <p className="mb-4 text-xs text-muted-foreground">
          {visible.length} platforms · {apiCount} with live feeds
          {discoveredCount > 0 ? ` · ${discoveredCount} discovered` : ""}
        </p>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((platform) => (
            <li key={platform.id}>
              <button
                type="button"
                onClick={() => onSelectPlatform(platform)}
                className="flex w-full items-start gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                  style={{ backgroundColor: `${platform.color}26`, color: readableColor(platform.color) }}
                  aria-hidden="true"
                >
                  {platform.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{platform.name}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{platform.country}</span>
                  <span className="mt-2 line-clamp-2 block text-xs text-muted-foreground">{platform.description}</span>
                  <span
                    className={cn(
                      "mt-3 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      platform.access === "api" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {platform.access === "api" ? "Live feed" : "Opens on site"}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
