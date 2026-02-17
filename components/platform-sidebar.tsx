"use client";

import { useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  platforms,
  regions,
  type Platform,
  type PlatformRegion,
} from "@/lib/platforms";
import {
  Search,
  ExternalLink,
  Globe,
  ChevronDown,
  ChevronRight,
  Monitor,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PlatformSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  onBrowsePlatform: (platform: Platform) => void;
  onOpenInNewTab: (url: string) => void;
  activePlatformId?: string;
}

export function PlatformSidebar({
  isOpen,
  onBrowsePlatform,
  onOpenInNewTab,
  activePlatformId,
}: PlatformSidebarProps) {
  const [search, setSearch] = useState("");
  const [expandedRegions, setExpandedRegions] = useState<Set<string>>(
    new Set(["global"])
  );

  const filteredPlatforms = platforms.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.country.toLowerCase().includes(search.toLowerCase())
  );

  const toggleRegion = (region: string) => {
    const next = new Set(expandedRegions);
    if (next.has(region)) {
      next.delete(region);
    } else {
      next.add(region);
    }
    setExpandedRegions(next);
  };

  const groupedPlatforms = regions.map((region) => ({
    ...region,
    platforms: filteredPlatforms.filter((p) => p.region === region.value),
  }));

  if (!isOpen) return null;

  return (
    <aside className="flex w-72 flex-col border-r border-sidebar-border bg-sidebar lg:w-80">
      <div className="flex items-center gap-2 border-b border-sidebar-border p-3">
        <Globe className="size-4 text-sidebar-primary" />
        <span className="text-sm font-semibold text-sidebar-foreground">
          Platforms
        </span>
        <Badge variant="secondary" className="ml-auto text-xs">
          {platforms.length}
        </Badge>
      </div>

      <div className="p-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search platforms..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 bg-sidebar-accent pl-8 text-sm"
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-2 pb-4">
          {groupedPlatforms.map(
            (group) =>
              group.platforms.length > 0 && (
                <div key={group.value} className="mb-1">
                  <button
                    onClick={() => toggleRegion(group.value)}
                    className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  >
                    {expandedRegions.has(group.value) ? (
                      <ChevronDown className="size-3" />
                    ) : (
                      <ChevronRight className="size-3" />
                    )}
                    {group.label}
                    <span className="ml-auto text-[10px] font-normal">
                      {group.platforms.length}
                    </span>
                  </button>

                  {expandedRegions.has(group.value) && (
                    <div className="mt-0.5 space-y-px">
                      {group.platforms.map((platform) => (
                        <PlatformItem
                          key={platform.id}
                          platform={platform}
                          isActive={activePlatformId === platform.id}
                          onBrowse={() => onBrowsePlatform(platform)}
                          onOpenNew={() => onOpenInNewTab(platform.url)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )
          )}
        </div>
      </ScrollArea>
    </aside>
  );
}

function PlatformItem({
  platform,
  isActive,
  onBrowse,
  onOpenNew,
}: {
  platform: Platform;
  isActive: boolean;
  onBrowse: () => void;
  onOpenNew: () => void;
}) {
  return (
    <div
      className={cn(
        "group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors",
        isActive
          ? "bg-sidebar-primary/10 text-sidebar-primary"
          : "text-sidebar-foreground hover:bg-sidebar-accent"
      )}
    >
      <button
        onClick={onBrowse}
        className="flex flex-1 items-center gap-2 text-left"
      >
        <div
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-[10px] font-bold"
          style={{
            backgroundColor: platform.color + "20",
            color: platform.color === "#010101" || platform.color === "#000000" || platform.color === "#252525" || platform.color === "#1D1D1B" ? "#888" : platform.color,
          }}
        >
          {platform.icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{platform.name}</div>
          <div className="truncate text-[10px] text-muted-foreground">
            {platform.country}
          </div>
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-6"
              onClick={onBrowse}
              aria-label={`Browse ${platform.name} inline`}
            >
              <Monitor className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Browse inline</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-6"
              onClick={onOpenNew}
              aria-label={`Open ${platform.name} in new tab`}
            >
              <ExternalLink className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Open in new tab</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
