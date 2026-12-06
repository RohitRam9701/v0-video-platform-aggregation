"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { platforms } from "@/lib/platforms";
import { RegionPicker } from "@/components/region-picker";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings2,
  Play,
  Bell,
  User,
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
    <header className="flex h-14 items-center justify-between border-b border-border bg-card/60 px-4 backdrop-blur-md">
      <div className="flex items-center gap-3">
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

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          className="hidden gap-2 md:flex h-9 bg-background/50 border-border/80 hover:bg-accent"
          onClick={onOpenSearch}
        >
          <Search className="size-3.5 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            Search all platforms...
          </span>
          <kbd className="ml-6 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            /
          </kbd>
        </Button>

        <RegionPicker />

        <Button
          variant="ghost"
          size="icon"
          className="md:hidden text-muted-foreground hover:text-foreground"
          onClick={onOpenSearch}
          aria-label="Search"
        >
          <Search className="size-5" />
        </Button>

        <div className="hidden items-center gap-1 md:flex">
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground relative"
            aria-label="Notifications"
          >
            <Bell className="size-4.5" />
            <div className="absolute top-2 right-2 size-1.5 rounded-full bg-primary" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenApiConfig}
            className="text-muted-foreground hover:text-foreground"
            aria-label="API Configuration"
          >
            <Settings2 className="size-4.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground"
            aria-label="User profile"
          >
            <User className="size-4.5" />
          </Button>
        </div>
      </div>
    </header>
  );
}
