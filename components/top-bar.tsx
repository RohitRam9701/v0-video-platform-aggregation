"use client";

/**
 * Top bar — deliberately minimal.
 *
 * It holds only three things so the search bar gets room and the left
 * sidebar carries the rest of the navigation:
 *   • OmniVid name (with platform count badge)
 *   • An expanded search bar (click to open full search)
 *   • The upload button
 *
 * Everything else — profiles & family, library, sections, AI, API keys,
 * Adult Mode, profile switching — lives in the left navigation rail.
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { platforms } from "@/lib/platforms";
import { PanelLeftClose, PanelLeftOpen, Play, Search, Upload } from "lucide-react";

interface TopBarProps {
  onToggleSidebar: () => void;
  onOpenSearch: () => void;
  sidebarOpen: boolean;
  onOpenUpload: () => void;
  /** When true, Adult Mode is active — adjust the search label. */
  adult?: boolean;
}

export function TopBar({
  onToggleSidebar,
  onOpenSearch,
  sidebarOpen,
  onOpenUpload,
  adult,
}: TopBarProps) {
  const [query, setQuery] = useState("");

  const submitSearch = () => {
    if (query.trim().length >= 2) {
      // Hand the query to the search view via a custom event the shell listens to.
      window.dispatchEvent(
        new CustomEvent("omnvid:open-search", { detail: { query: query.trim() } }),
      );
    } else {
      onOpenSearch();
    }
  };

  return (
    <header className="flex h-14 items-center justify-between gap-3 border-b border-border bg-card/60 px-3 backdrop-blur-md md:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleSidebar}
          className="text-muted-foreground hover:text-foreground"
          aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="size-5" />
          ) : (
            <PanelLeftOpen className="size-5" />
          )}
        </Button>

        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary glow-primary">
            <Play className="size-4 fill-primary-foreground text-primary-foreground" />
          </div>
          <div className="flex items-center gap-1.5">
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              OmniVid
            </h1>
            <Badge variant="secondary" className="text-[9px] px-1.5 py-0 font-mono">
              {platforms.length}
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-end gap-2">
        {/* Expanded search bar */}
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && submitSearch()}
            onFocus={() => {
              if (query.trim().length < 2) onOpenSearch();
            }}
            placeholder={adult ? "Search adult videos…" : "Search all platforms…"}
            aria-label="Search videos"
            className="h-9 w-full rounded-full border border-border/80 bg-background/50 pl-9 pr-16 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <kbd className="absolute top-1/2 right-3 -translate-y-1/2 hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:block">
            /
          </kbd>
        </div>

        <Button
          variant="outline"
          className="gap-2 h-9 bg-background/50 border-border/80 hover:bg-accent"
          onClick={onOpenUpload}
          aria-label="Upload video"
        >
          <Upload className="size-3.5 text-primary" />
          <span className="hidden sm:inline text-sm font-medium">Upload</span>
        </Button>
      </div>
    </header>
  );
}
