"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeedGrid } from "@/components/feed-grid";
import { ProfileApiKeysDialog } from "@/components/omnvid/profile-api-keys-dialog";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { nativeVideosToMediaItems } from "@/lib/native-videos";
import { getActiveMode } from "@/lib/adult-mode";
import { canManageApiKeys, getProfileApiConfig } from "@/lib/profile-store";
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
  country: string;
}

export function PlatformBrowser({ platform, onSelectPlatform, country }: PlatformBrowserProps) {
  const { activeProfile } = useOmnvid();
  const mode = getActiveMode(activeProfile.id);
  const prismItems = useMemo(
    () => nativeVideosToMediaItems(activeProfile.id, mode),
    [activeProfile.id, mode],
  );
  const [apiKeysOpen, setApiKeysOpen] = useState(false);

  if (!platform) {
    return <PlatformDirectory onSelectPlatform={onSelectPlatform} />;
  }

  // Whether this API platform already has its required keys configured.
  const apiConfig = useMemo(() => {
    try {
      return getProfileApiConfig(activeProfile.id);
    } catch {
      return { keys: {} as Record<string, string>, enabledProviders: [] as string[] };
    }
  }, [activeProfile.id]);
  const platformNeedsKey =
    platform.access === "api" &&
    platform.id !== "prism" &&
    (apiConfig.enabledProviders.length === 0 ||
      !apiConfig.enabledProviders.includes(platform.id));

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
          <Button asChild className="gap-2">
            <a href={platform.url} target="_blank" rel="noopener noreferrer">
              Open on {platform.name}
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        {backButton}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-foreground">{platform.name}</h2>
          <p className="truncate text-xs text-muted-foreground">{platform.accessNote}</p>
        </div>
        {platform.access === "api" && platformNeedsKey && canManageApiKeys(activeProfile) && (
          <Button variant="outline" size="sm" onClick={() => setApiKeysOpen(true)} className="gap-1.5">
            <KeyRound className="size-3.5" />
            Manage API Keys
          </Button>
        )}
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <a href={platform.url} target="_blank" rel="noopener noreferrer">
            Open site
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="p-4 lg:p-6">
          <FeedGrid key={platform.id} countryCode={country} filter="trending" platformId={platform.id} />
        </div>
      </div>
      <ProfileApiKeysDialog
        profile={activeProfile}
        open={apiKeysOpen}
        onOpenChange={setApiKeysOpen}
        onChange={() => {}}
      />
    </div>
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
          {visible.length} platforms · {apiCount} with live API feeds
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
                    {platform.access === "api" ? "Live API feed" : "Opens on site"}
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
