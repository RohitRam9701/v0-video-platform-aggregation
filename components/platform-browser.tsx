"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FeedView } from "@/components/feed-view";
import {
  API_PLATFORM_IDS,
  categories,
  platforms,
  regions,
  type Platform,
  type PlatformCategory,
  type PlatformRegion,
} from "@/lib/platforms";
import { platformSearchUrl } from "@/lib/search-links";
import type { FeedKind } from "@/lib/providers/types";
import { ArrowLeft, ExternalLink, Search, Zap } from "lucide-react";

interface PlatformBrowserProps {
  platform: Platform | null;
  onSelectPlatform: (platform: Platform | null) => void;
  onOpenApiConfig?: () => void;
}

/** Which feed each API platform contributes. */
const PLATFORM_KIND: Record<string, FeedKind> = {
  twitch: "live",
  "internet-archive": "popular",
  niconico: "popular",
  "youtube-shorts": "shorts",
};

const darkColors = ["#010101", "#000000", "#252525", "#1D1D1B"];

export function PlatformBrowser({ platform, onSelectPlatform, onOpenApiConfig }: PlatformBrowserProps) {
  const [categoryFilter, setCategoryFilter] = useState<PlatformCategory>("all");
  const [regionFilter, setRegionFilter] = useState<PlatformRegion | null>(null);
  const [apiOnly, setApiOnly] = useState(false);
  const [q, setQ] = useState("");

  if (!platform) {
    const filtered = platforms.filter((p) => {
      if (categoryFilter !== "all" && !p.category.includes(categoryFilter)) return false;
      if (regionFilter && p.region !== regionFilter) return false;
      if (apiOnly && !API_PLATFORM_IDS.has(p.id)) return false;
      return true;
    });

    return (
      <div className="flex h-full flex-col">
        <div className="border-b border-border p-4">
          <h2 className="mb-1 text-lg font-semibold text-foreground">Browse Video Platforms</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Platforms marked <Badge variant="outline" className="mx-0.5 px-1 py-0 text-[9px] text-emerald-500">API</Badge>
            stream their videos straight into OmniVid. For the rest, OmniVid links you to their own site.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Category:</span>
            {categories.map((cat) => (
              <Button
                key={cat.value}
                variant={categoryFilter === cat.value ? "default" : "outline"}
                size="sm"
                onClick={() => setCategoryFilter(cat.value)}
              >
                {cat.label}
              </Button>
            ))}
            <div className="mx-2 h-5 w-px bg-border" />
            <span className="text-xs font-medium text-muted-foreground">Region:</span>
            <Button variant={regionFilter === null ? "secondary" : "outline"} size="sm" onClick={() => setRegionFilter(null)}>
              All
            </Button>
            {regions.map((r) => (
              <Button
                key={r.value}
                variant={regionFilter === r.value ? "secondary" : "outline"}
                size="sm"
                onClick={() => setRegionFilter(regionFilter === r.value ? null : r.value)}
              >
                {r.label}
              </Button>
            ))}
            <div className="mx-2 h-5 w-px bg-border" />
            <Button variant={apiOnly ? "secondary" : "outline"} size="sm" onClick={() => setApiOnly(!apiOnly)} className="gap-1.5">
              <Zap className="size-3.5" />
              API only
            </Button>
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((p) => (
              <button
                key={p.id}
                onClick={() => onSelectPlatform(p)}
                className="group flex flex-col items-start gap-3 rounded-xl border border-border bg-card p-4 text-left transition-all hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
              >
                <div className="flex w-full items-center justify-between">
                  <div
                    className="flex size-10 items-center justify-center rounded-lg text-sm font-bold"
                    style={{ backgroundColor: p.color + "20", color: darkColors.includes(p.color) ? "#888" : p.color }}
                  >
                    {p.icon}
                  </div>
                  {API_PLATFORM_IDS.has(p.id) && (
                    <Badge variant="outline" className="px-1.5 py-0 text-[10px] text-emerald-500 border-emerald-500/30">
                      API
                    </Badge>
                  )}
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">{p.name}</h3>
                  <p className="text-xs text-muted-foreground">{p.country}</p>
                </div>
                <p className="line-clamp-2 text-xs text-muted-foreground/80">{p.description}</p>
                <div className="flex flex-wrap gap-1">
                  {p.category.map((cat) => (
                    <Badge key={cat} variant="secondary" className="text-[10px]">
                      {cat}
                    </Badge>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>
      </div>
    );
  }

  const hasApi = API_PLATFORM_IDS.has(platform.id);
  const search = platformSearchUrl(platform, q.trim() || "trending");

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border bg-card/50 px-4 py-2">
        <Button variant="ghost" size="icon-sm" onClick={() => onSelectPlatform(null)} aria-label="Back to platform list">
          <ArrowLeft className="size-4" />
        </Button>
        <span className="size-2 rounded-full" style={{ backgroundColor: platform.color }} />
        <h3 className="text-sm font-semibold text-foreground">{platform.name}</h3>
        {hasApi && (
          <Badge variant="outline" className="px-1.5 py-0 text-[10px] text-emerald-500 border-emerald-500/30">
            API
          </Badge>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto gap-1.5 text-xs"
          onClick={() => window.open(platform.url, "_blank", "noopener,noreferrer")}
        >
          <ExternalLink className="size-3.5" />
          Open {platform.name}
        </Button>
      </div>

      <div className="flex-1 overflow-auto">
        {hasApi ? (
          <FeedView
            kind={PLATFORM_KIND[platform.id] ?? "trending"}
            platform={platform.id === "youtube-shorts" ? "youtube" : platform.id}
            vertical={platform.id === "youtube-shorts"}
            title={platform.name}
            subtitle={platform.description}
            onOpenApiConfig={onOpenApiConfig}
          />
        ) : (
          <div className="mx-auto flex max-w-lg flex-col items-center gap-4 p-8 text-center">
            <div
              className="flex size-20 items-center justify-center rounded-2xl text-2xl font-bold"
              style={{ backgroundColor: platform.color + "20", color: darkColors.includes(platform.color) ? "#888" : platform.color }}
            >
              {platform.icon}
            </div>
            <h3 className="text-lg font-semibold text-foreground">{platform.name}</h3>
            <p className="text-sm text-muted-foreground">{platform.description}</p>
            <p className="text-xs text-muted-foreground">
              {platform.name} doesn&apos;t offer a public API for fetching its videos, so its feed can&apos;t be shown inside
              OmniVid. You can search it on its own site:
            </p>
            <form
              className="flex w-full items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                window.open(search.url, "_blank", "noopener,noreferrer");
              }}
            >
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${platform.name}...`} />
              <Button type="submit" className="gap-2">
                <Search className="size-4" />
                {search.isSearch ? "Search" : "Open"}
              </Button>
            </form>
            {platform.apiFeatures.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1">
                {platform.apiFeatures.map((f) => (
                  <Badge key={f} variant="outline" className="text-[10px]">
                    {f}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
