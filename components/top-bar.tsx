"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { platforms } from "@/lib/platforms";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Search,
  Settings2,
  BookOpen,
  Bot,
  EyeOff,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProfileSwitcher } from "@/components/omnvid/profile-switcher";

interface TopBarProps {
  onToggleSidebar: () => void;
  onOpenSearch: () => void;
  onOpenApiConfig: () => void;
  sidebarOpen: boolean;
  onOpenLibrary: () => void;
  onOpenSections: () => void;
  onOpenAi: () => void;
  onOpenAdult: () => void;
  onOpenProfileManager: () => void;
  onOpenApiKeys: () => void;
  onOpenUpload: () => void;
  /** When true, Adult Mode is active — show lock/turn-off controls and an adult search label. */
  adult?: boolean;
  onLockAdult?: () => void;
  onTurnOffAdult?: () => void;
}

export function TopBar({
  onToggleSidebar,
  onOpenSearch,
  onOpenApiConfig,
  sidebarOpen,
  onOpenLibrary,
  onOpenSections,
  onOpenAi,
  onOpenAdult,
  onOpenProfileManager,
  onOpenApiKeys,
  onOpenUpload,
  adult,
  onLockAdult,
  onTurnOffAdult,
}: TopBarProps) {
  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-card/60 px-3 backdrop-blur-md md:px-4">
      <div className="flex items-center gap-2">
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

        <div className="ml-1 hidden items-center gap-2 lg:flex">
          <Button
            variant="outline"
            size="sm"
            className="h-9 gap-2 border-border/80 bg-background/50 hover:bg-accent"
            onClick={onOpenSections}
          >
            <BookOpen className="size-4" />
            <span className="text-sm font-medium">Sections</span>
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          className="gap-2 h-9 bg-background/50 border-border/80 hover:bg-accent"
          onClick={onOpenUpload}
          aria-label="Upload video"
        >
          <Upload className="size-3.5 text-primary" />
          <span className="hidden sm:inline text-sm font-medium">Upload</span>
        </Button>

        <Button
          variant="outline"
          className="hidden gap-2 md:flex h-9 bg-background/50 border-border/80 hover:bg-accent"
          onClick={onOpenSearch}
        >
          <Search className="size-3.5 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            {adult ? "Search adult videos…" : "Search all platforms..."}
          </span>
          <kbd className="ml-6 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            /
          </kbd>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="md:hidden text-muted-foreground hover:text-foreground"
          onClick={onOpenSearch}
          aria-label="Search"
        >
          <Search className="size-5" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground"
          onClick={onOpenLibrary}
          aria-label="Library"
        >
          <BookOpen className="size-4.5" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenApiConfig}
          className="text-muted-foreground hover:text-foreground"
          aria-label="API sources"
        >
          <Settings2 className="size-4.5" />
        </Button>

        {adult && (
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 h-9 bg-background/50 border-border/80 hover:bg-accent"
              onClick={onLockAdult}
              aria-label="Lock Adult Mode"
            >
              <EyeOff className="size-3.5" />
              <span className="hidden sm:inline text-sm font-medium">Lock</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground hover:text-foreground"
              onClick={onTurnOffAdult}
              aria-label="Turn off Adult Mode"
            >
              <ShieldCheck className="size-3.5 text-primary" />
              <span className="hidden sm:inline text-sm font-medium">Adult</span>
            </Button>
          </div>
        )}

        <ProfileSwitcher />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground"
              aria-label="More settings"
            >
              <Users className="size-4.5 rotate-90" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={onOpenSections}>
              <Settings2 className="size-4" />
              Custom sections
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onOpenAi}>
              <Bot className="size-4" />
              AI customization
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onOpenApiKeys}>
              <KeyRound className="size-4" />
              API Keys
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onOpenAdult}>
              <ShieldAlert className="size-4" />
              Adult Mode
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onOpenProfileManager}>
              <Users className="size-4" />
              Family management
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
