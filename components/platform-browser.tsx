"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  platforms,
  categories,
  regions,
  type Platform,
  type PlatformCategory,
  type PlatformRegion,
} from "@/lib/platforms";
import {
  ExternalLink,
  Globe,
  RefreshCw,
  ArrowLeft,
  Monitor,
  Info,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PlatformBrowserProps {
  platform: Platform | null;
  onSelectPlatform: (platform: Platform) => void;
}

export function PlatformBrowser({
  platform,
  onSelectPlatform,
}: PlatformBrowserProps) {
  const [categoryFilter, setCategoryFilter] = useState<PlatformCategory>("all");
  const [regionFilter, setRegionFilter] = useState<PlatformRegion | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [showInfo, setShowInfo] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(
    platform?.countryVariants?.[0]?.code ?? null
  );

  // Get current platform URL based on selected country
  const getCurrentUrl = () => {
    if (!platform) return "";
    if (!selectedCountry || !platform.countryVariants) {
      return platform.url;
    }
    const variant = platform.countryVariants.find(v => v.code === selectedCountry);
    if (!variant) return platform.url;
    return `https://${variant.domain}`;
  };

  if (!platform) {
    // Platform selection grid
    const filtered = platforms.filter((p) => {
      if (categoryFilter !== "all" && !p.category.includes(categoryFilter))
        return false;
      if (regionFilter && p.region !== regionFilter) return false;
      return true;
    });

    return (
      <div className="flex h-full flex-col">
        <div className="border-b border-border p-4">
          <h2 className="mb-3 text-lg font-semibold text-foreground">
            Browse Video Platforms
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Category:
            </span>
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
            <span className="text-xs font-medium text-muted-foreground">
              Region:
            </span>
            <Button
              variant={regionFilter === null ? "secondary" : "outline"}
              size="sm"
              onClick={() => setRegionFilter(null)}
            >
              All
            </Button>
            {regions.map((r) => (
              <Button
                key={r.value}
                variant={regionFilter === r.value ? "secondary" : "outline"}
                size="sm"
                onClick={() =>
                  setRegionFilter(regionFilter === r.value ? null : r.value)
                }
              >
                {r.label}
              </Button>
            ))}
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
                    style={{
                      backgroundColor: p.color + "20",
                      color: p.color === "#010101" || p.color === "#000000" || p.color === "#252525" || p.color === "#1D1D1B" ? "#888" : p.color,
                    }}
                  >
                    {p.icon}
                  </div>
                  <ExternalLink className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">{p.name}</h3>
                  <p className="text-xs text-muted-foreground">{p.country}</p>
                </div>
                <p className="line-clamp-2 text-xs text-muted-foreground/80">
                  {p.description}
                </p>
                <div className="flex flex-wrap gap-1">
                  {p.category.map((cat) => (
                    <Badge key={cat} variant="secondary" className="text-[10px]">
                      {cat}
                    </Badge>
                  ))}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Zap className="size-3" />
                  {p.apiFeatures.length} API features
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>
      </div>
    );
  }

  // Iframe browser view
  return (
    <div className="flex h-full flex-col">
      {/* Browser toolbar */}
      <div className="flex flex-col gap-2 border-b border-border bg-card/50 px-4 py-2">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onSelectPlatform(null as unknown as Platform)}
            aria-label="Back to platform list"
          >
            <ArrowLeft className="size-4" />
          </Button>

          <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 flex-1 max-w-2xl">
            <Globe className="size-3.5 text-muted-foreground" />
            <span className="truncate text-sm text-muted-foreground">
              {getCurrentUrl()}
            </span>
            <div
              className="ml-auto size-2 rounded-full"
              style={{ backgroundColor: platform.color }}
            />
          </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setIframeKey((k) => k + 1)}
            aria-label="Refresh"
          >
            <RefreshCw className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setShowInfo(!showInfo)}
            aria-label="Platform info"
          >
            <Info className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() =>
              window.open(getCurrentUrl(), "_blank", "noopener,noreferrer")
            }
            aria-label="Open in new tab"
          >
            <ExternalLink className="size-4" />
          </Button>
        </div>
        </div>

        {/* Country selector */}
        {platform.countryVariants && platform.countryVariants.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              Region:
            </span>
            {platform.countryVariants.map((variant) => (
              <Button
                key={variant.code}
                variant={selectedCountry === variant.code ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedCountry(variant.code)}
                className="whitespace-nowrap text-xs"
              >
                {variant.flag} {variant.name}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Info panel */}
      {showInfo && (
        <div className="border-b border-border bg-card/80 px-4 py-3">
          <div className="flex items-start gap-4">
            <div
              className="flex size-12 shrink-0 items-center justify-center rounded-lg text-lg font-bold"
              style={{
                backgroundColor: platform.color + "20",
                color: platform.color === "#010101" || platform.color === "#000000" ? "#888" : platform.color,
              }}
            >
              {platform.icon}
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-foreground">{platform.name}</h3>
              <p className="mb-2 text-xs text-muted-foreground">
                {platform.description}
              </p>
              <div className="flex flex-wrap gap-1">
                {platform.apiFeatures.map((feat) => (
                  <Badge key={feat} variant="outline" className="text-[10px]">
                    {feat}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Iframe */}
      <div className="relative flex-1">
        {platform.embedSupported ? (
          <iframe
            key={iframeKey}
            src={platform.url}
            className="size-full border-0"
            title={`${platform.name} embedded view`}
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-popups-to-escape-sandbox"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 p-8">
            <div
              className="flex size-20 items-center justify-center rounded-2xl text-2xl font-bold"
              style={{
                backgroundColor: platform.color + "20",
                color: platform.color === "#010101" || platform.color === "#000000" ? "#888" : platform.color,
              }}
            >
              {platform.icon}
            </div>
            <h3 className="text-lg font-semibold text-foreground">
              {platform.name}
            </h3>
            <p className="max-w-md text-center text-sm text-muted-foreground">
              For security and business reasons, {platform.name} does not allow inline embedding. Click the button below to open it in a new tab, or choose a country variant to see region-specific content.
            </p>
            <Button
              onClick={() =>
                window.open(platform.url, "_blank", "noopener,noreferrer")
              }
              className="gap-2"
            >
              <ExternalLink className="size-4" />
              Open {platform.name} in New Tab
            </Button>
            {platform.apiFeatures.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-center text-xs font-medium text-muted-foreground">
                  Available API Features
                </p>
                <div className="flex flex-wrap justify-center gap-1">
                  {platform.apiFeatures.map((feat) => (
                    <Badge key={feat} variant="outline" className="text-[10px]">
                      {feat}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
