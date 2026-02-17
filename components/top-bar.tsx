"use client";

import { Button } from "@/components/ui/button";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings2,
  Play,
} from "lucide-react";

interface TopBarProps {
  onToggleSidebar: () => void;
  onOpenSearch: () => void;
  onOpenApiConfig: () => void;
  sidebarOpen: boolean;
}

export function TopBar({
  onToggleSidebar,
  onOpenSearch,
  onOpenApiConfig,
  sidebarOpen,
}: TopBarProps) {
  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="size-5" />
          ) : (
            <PanelLeftOpen className="size-5" />
          )}
        </Button>

        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary">
            <Play className="size-4 fill-primary-foreground text-primary-foreground" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            OmniVid
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          className="hidden gap-2 md:flex"
          onClick={onOpenSearch}
        >
          <Search className="size-4" />
          <span className="text-muted-foreground">
            Search across all platforms...
          </span>
          <kbd className="ml-8 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
            /
          </kbd>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={onOpenSearch}
          aria-label="Search"
        >
          <Search className="size-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenApiConfig}
          aria-label="API Configuration"
        >
          <Settings2 className="size-5" />
        </Button>
      </div>
    </header>
  );
}
