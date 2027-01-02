"use client";

/**
 * Left navigation rail.
 *
 * This is the single hub for everything about the user's own channel and the
 * app's navigation — modelled on the YouTube left menu. It is always visible
 * (not just on the Browse tab) and holds:
 *
 *   • Profiles       — profile and family management
 *   • Navigation     — Browse, History, Library, Liked videos,
 *                      Your videos, Platforms, Discover
 *   • Manage         — Unrestricted Mode
 *
 * The top bar is deliberately minimal (OmniVid name + search + upload); all
 * other controls live here so the search bar gets room and the sidebar is
 * used properly.
 */

import { useEffect, useState } from "react";
import { AvatarVisual } from "@/components/omnvid/avatar-picker";
import {
  BookOpen,
  ChevronDown,
  ExternalLink,
  Heart,
  LayoutGrid,
  ListVideo,
  PlaySquare,
  ShieldAlert,
  ShieldCheck,
  Tv,
  Upload,
  Users,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { getActiveChannel, listChannels, setActiveChannel } from "@/lib/profile-store";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Platform } from "@/lib/platforms";
interface WorkspaceSidebarProps {
  isOpen: boolean;
  activeTab: string;
  onSelectTab: (value: string) => void;
  adult: boolean;
  onBrowsePlatform: (platform: Platform) => void;
  onOpenClips: () => void;
}

/** Nav item definition for the rail. */
interface NavItem {
  value: string;
  /** Translation key for the label. */
  tKey: string;
  icon: typeof LayoutGrid;
  group: "nav" | "manage";
}

const NAV_ITEMS: NavItem[] = [
  // Discover: find content, explore platforms, and open the universal player.
  { value: "browse", tKey: "Browse Feed", icon: LayoutGrid, group: "nav" },
  { value: "platforms", tKey: "Explore platforms", icon: Tv, group: "nav" },
  { value: "master-player", tKey: "Master Player", icon: PlaySquare, group: "nav" },
  // Your space: personal library, liked items, and channel uploads.
  { value: "watch-later", tKey: "Library", icon: BookOpen, group: "nav" },
  { value: "liked", tKey: "Liked videos", icon: Heart, group: "nav" },
  { value: "my-videos", tKey: "Your videos", icon: Upload, group: "nav" },
  { value: "community-videos", tKey: "Community videos", icon: Users, group: "nav" },
];

const MANAGE_ITEMS: NavItem[] = [
  { value: "manage:adult", tKey: "manage.adult", icon: ShieldAlert, group: "manage" },
];

export function WorkspaceSidebar({
  isOpen,
  activeTab,
  onSelectTab,
  adult,
  onBrowsePlatform,
  onOpenClips,
}: WorkspaceSidebarProps) {
  const { activeProfile, refresh } = useOmnvid();
  const { t } = useTranslation(activeProfile.language);
  const [activeChannel, setActiveChannelState] = useState(() => getActiveChannel(activeProfile.id, "normal"));
  useEffect(() => {
    const sync = () => setActiveChannelState(getActiveChannel(activeProfile.id, "normal"));
    sync();
    window.addEventListener("omnivid:profile-changed", sync);
    window.addEventListener("omnivid:channel-changed", sync);
    return () => {
      window.removeEventListener("omnivid:profile-changed", sync);
      window.removeEventListener("omnivid:channel-changed", sync);
    };
  }, [activeProfile.id]);
  const switchChannel = (channelId: string) => {
    setActiveChannel(activeProfile.id, channelId, "normal");
    setActiveChannelState(getActiveChannel(activeProfile.id, "normal"));
    refresh();
  };
  // In Unrestricted Mode the rail serves Unrestricted content — same framework, additional sources.
  if (adult) {
    return (
      <AdultNavRail
        isOpen={isOpen}
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        onOpenClips={onOpenClips}
      />
    );
  }

  const handleNav = (value: string) => {
    if (value.startsWith("manage:")) {
      // Manage items render in the main frame (as full-page panels), not as
      // popup dialogs — switch the main-frame tab to the matching panel.
      onSelectTab(value);
      return;
    }
    // Nav items switch the main-frame tab. "platforms" just opens the
    // Platforms tab (a specific platform is selected separately via
    // onBrowsePlatform); the browse platform selection is left untouched.
    onSelectTab(value);
  };

  return (
    <aside
      id="omnivid-navigation-sidebar"
      aria-label="Main navigation"
      className={cn(
        "my-2 ml-2 flex shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-card/30 transition-[width] duration-[1ms] ease-out",
        isOpen ? "w-52 lg:w-54 xl:w-56" : "w-[4.5rem]",
      )}
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className={cn("flex min-h-full flex-col gap-1 py-3", "px-1.5")}>
          <div className={cn("flex h-11 items-center gap-2 rounded-lg border border-border bg-card/50", "px-2")}>
            <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10">
              {activeChannel?.avatar ? <AvatarVisual value={activeChannel.avatar} className="size-full" /> : <Tv className="size-4 text-muted-foreground" />}
            </span>
            <div className="min-w-0 flex-1 overflow-hidden transition-opacity duration-100" style={{ opacity: isOpen ? 1 : 0 }}><p className="text-[10px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">Active channel</p><p className="truncate whitespace-nowrap text-xs font-semibold">{activeChannel?.name ?? "No channel selected"}</p></div>
            {isOpen && <DropdownMenu>
              <DropdownMenuTrigger asChild><button type="button" className="rounded p-1 text-muted-foreground hover:bg-accent" aria-label="Switch channel"><ChevronDown className="size-4" /></button></DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {listChannels(activeProfile.id, "normal").map(channel => <DropdownMenuItem key={channel.id} onSelect={() => switchChannel(channel.id)}>{channel.name}{channel.id === activeChannel?.id ? " ✓" : ""}</DropdownMenuItem>)}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => handleNav("my-videos")}>Manage channels</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>}
          </div>


          {/* Navigation */}
          <nav aria-label="Sections" className="flex flex-col gap-0.5 pt-2">
            {NAV_ITEMS.map((item, index) => {
              const Icon = item.icon;
              const active = activeTab === item.value;
              return (
                <div key={item.value} className="contents">
                  {index === 0 && (
                    <span className={cn("w-full pb-1 font-semibold uppercase whitespace-nowrap text-muted-foreground text-center", isOpen ? "px-2.5 text-left text-[10px] tracking-wider" : "px-0 text-[9px] tracking-[0.04em]")}>Discover</span>
                  )}
                  {index === 3 && (
                    <span className={cn("mt-3 w-full pb-1 text-center font-semibold uppercase whitespace-nowrap text-muted-foreground", isOpen ? "px-2.5 text-left text-[10px] tracking-wider" : "px-0 text-[9px] tracking-[0.04em]")}>You</span>
                  )}
                  <button
                  type="button"
                  aria-current={active ? "page" : undefined}
                  title={t(item.tKey)}
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "mx-0.5 flex h-10 w-[calc(100%-0.25rem)] items-center gap-2 rounded-lg text-sm font-medium transition-colors", isOpen ? "justify-start px-2" : "justify-center px-0",
                    active
                      ? "bg-primary/20 text-foreground ring-1 ring-inset ring-primary/25"
                      : "text-muted-foreground hover:text-foreground hover:bg-primary/20 hover:ring-1 hover:ring-inset hover:ring-primary/25",
                  )}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center"><Icon className="size-4 shrink-0" aria-hidden="true" /></span>
                  <span className={cn("truncate whitespace-nowrap transition-opacity duration-100", isOpen ? "min-w-0 flex-1" : "w-0 flex-none overflow-hidden")} style={{ opacity: isOpen ? 1 : 0 }}>{t(item.tKey)}</span>
                  </button>
                </div>
              );
            })}
          </nav>

          {/* Manage */}
          <nav aria-label="Management" className="flex flex-col gap-0.5 pt-3">
            <span className={cn("w-full pb-1 font-semibold uppercase whitespace-nowrap text-muted-foreground text-center", isOpen ? "px-2.5 text-left text-[10px] tracking-wider" : "px-0 text-[9px] tracking-[0.04em]")}>Manage</span>
            {MANAGE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  title={t(item.tKey)}
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "mx-0.5 flex h-10 w-[calc(100%-0.25rem)] items-center gap-2 rounded-lg text-sm font-medium transition-colors", isOpen ? "justify-start px-2" : "justify-center px-0",
                    "text-muted-foreground hover:text-foreground hover:bg-primary/20 hover:ring-1 hover:ring-inset hover:ring-primary/25",
                  )}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center"><Icon className="size-4 shrink-0" aria-hidden="true" /></span>
                  <span className={cn("truncate whitespace-nowrap transition-opacity duration-100", isOpen ? "min-w-0 flex-1" : "w-0 flex-none overflow-hidden")} style={{ opacity: isOpen ? 1 : 0 }}>{t(item.tKey)}</span>
                </button>
              );
            })}
          </nav>
          <div className={cn("mt-auto border-t border-border pt-3", isOpen ? "px-1" : "px-0")}>
            <span className={cn("w-full pb-1 font-semibold uppercase whitespace-nowrap text-muted-foreground text-center", isOpen ? "px-2.5 text-left text-[10px] tracking-wider" : "px-0 text-[9px] tracking-[0.04em]")}>Account</span>
            <button type="button" title={activeProfile.name + " · Profiles & account"} onClick={() => handleNav("manage:profiles")}
              className={cn("mx-0.5 flex h-10 w-[calc(100%-0.25rem)] items-center gap-2 rounded-lg text-sm transition-colors hover:bg-primary/20 hover:ring-1 hover:ring-inset hover:ring-primary/25", isOpen ? "justify-start px-2" : "justify-center px-0", activeTab === "manage:profiles" ? "bg-primary/20 text-foreground ring-1 ring-inset ring-primary/25" : "text-muted-foreground")}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10"><AvatarVisual value={activeProfile.avatar} className="size-full" /></span>
              <span className={cn("truncate whitespace-nowrap transition-opacity duration-100", isOpen ? "min-w-0 flex-1" : "w-0 flex-none overflow-hidden")} style={{ opacity: isOpen ? 1 : 0 }}>{activeProfile.name} · Profiles</span>
            </button>
          </div>
        </div>
      </ScrollArea>
    </aside>
  );
}

/* --------------------------------- Adult rail -------------------------------- */

/**
 * Unrestricted Mode navigation rail — same framework and layout as the normal rail,
 * serving Unrestricted content. The nav items route to the adult views; the Browse
 * detail shows the active adult category and its sites.
 */
function AdultNavRail({
  isOpen,
  activeTab,
  onSelectTab,
  onOpenClips,
}: {
  isOpen: boolean;
  activeTab: string;
  onSelectTab: (value: string) => void;
  onOpenClips: () => void;
}) {
  const { activeProfile, refresh } = useOmnvid();
  const { t } = useTranslation(activeProfile.language);
  const [activeAdultChannel, setActiveAdultChannel] = useState(() => getActiveChannel(activeProfile.id, "adult"));
  useEffect(() => {
    const sync = () => setActiveAdultChannel(getActiveChannel(activeProfile.id, "adult"));
    sync();
    window.addEventListener("omnivid:profile-changed", sync);
    window.addEventListener("omnivid:channel-changed", sync);
    return () => {
      window.removeEventListener("omnivid:profile-changed", sync);
      window.removeEventListener("omnivid:channel-changed", sync);
    };
  }, [activeProfile.id]);
  const switchAdultChannel = (channelId: string) => {
    setActiveChannel(activeProfile.id, channelId, "adult");
    setActiveAdultChannel(getActiveChannel(activeProfile.id, "adult"));
    refresh();
  };

  const adultNav = NAV_ITEMS.map((item) =>
    item.value === "browse" ? { ...item, label: "Browse" } : item,
  );

  const handleNav = (value: string) => {
    if (value.startsWith("manage:")) {
      // Manage items render in the main frame (as full-page panels), not as
      // popup dialogs — switch the main-frame tab to the matching panel.
      onSelectTab(value);
      return;
    }
    if (value === "clips") {
      onOpenClips();
      return;
    }
    onSelectTab(value);
  };

  return (
    <aside
      id="omnivid-navigation-sidebar"
      aria-label="Unrestricted mode navigation"
      className={cn(
        "flex shrink-0 flex-col overflow-hidden border-r border-border bg-card/30 transition-[width] duration-[1ms] ease-out",
        isOpen ? "w-52 lg:w-54 xl:w-56" : "w-[4.5rem]",
      )}
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className={cn("flex min-h-full flex-col gap-1 py-3", "px-1.5")}>
          <div className={cn("flex h-11 items-center gap-2 rounded-lg border border-border bg-card/50", isOpen ? "px-2" : "justify-center px-0")}>
            <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10">{activeAdultChannel?.avatar ? <AvatarVisual value={activeAdultChannel.avatar} className="size-full" /> : <Tv className="size-4" />}</span>
            <div className="min-w-0 flex-1 overflow-hidden transition-opacity duration-100" style={{ opacity: isOpen ? 1 : 0 }}><p className="text-[10px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">Active channel</p><p className="truncate whitespace-nowrap text-xs font-semibold">{activeAdultChannel?.name ?? "No channel selected"}</p></div>
            {isOpen && <DropdownMenu>
              <DropdownMenuTrigger asChild><button type="button" className="rounded p-1 text-muted-foreground hover:bg-accent" aria-label="Switch Unrestricted channel"><ChevronDown className="size-4" /></button></DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {listChannels(activeProfile.id, "adult").map(channel => <DropdownMenuItem key={channel.id} onSelect={() => switchAdultChannel(channel.id)}>{channel.name}{channel.id === activeAdultChannel?.id ? " ✓" : ""}</DropdownMenuItem>)}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => handleNav("my-videos")}>Manage channels</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>}
          </div>
          {/* Navigation */}
          <nav aria-label="Sections" className="flex flex-col gap-0.5 pt-2">
            {adultNav.map((item, index) => {
              const Icon = item.icon;
              const activeTabMatch = activeTab === item.value;
              return (
                <div key={item.value} className="contents">
                  {index === 0 && (
                    <span className={cn("w-full pb-1 font-semibold uppercase whitespace-nowrap text-muted-foreground text-center", isOpen ? "px-2.5 text-left text-[10px] tracking-wider" : "px-0 text-[9px] tracking-[0.04em]")}>Discover</span>
                  )}
                  {index === 3 && (
                    <span className={cn("mt-3 w-full pb-1 text-center font-semibold uppercase whitespace-nowrap text-muted-foreground", isOpen ? "px-2.5 text-left text-[10px] tracking-wider" : "px-0 text-[9px] tracking-[0.04em]")}>You</span>
                  )}
                <button
                  type="button"
                  aria-current={activeTabMatch ? "page" : undefined}
                  title={t(item.tKey)}
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "mx-0.5 flex h-10 w-[calc(100%-0.25rem)] items-center gap-2 rounded-lg text-sm font-medium transition-colors", isOpen ? "justify-start px-2" : "justify-center px-0",
                    activeTabMatch
                      ? "bg-primary/20 text-foreground ring-1 ring-inset ring-primary/25"
                      : "text-muted-foreground hover:text-foreground hover:bg-primary/20 hover:ring-1 hover:ring-inset hover:ring-primary/25",
                  )}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center"><Icon className="size-4 shrink-0" aria-hidden="true" /></span>
                  <span className={cn("truncate whitespace-nowrap transition-opacity duration-100", isOpen ? "min-w-0 flex-1" : "w-0 flex-none overflow-hidden")} style={{ opacity: isOpen ? 1 : 0 }}>{t(item.tKey)}</span>
                </button>
                </div>
              );
            })}
          </nav>

          {/* Manage */}
          <nav aria-label="Management" className="flex flex-col gap-0.5 pt-3">
            <span className={cn("w-full pb-1 font-semibold uppercase whitespace-nowrap text-muted-foreground text-center", isOpen ? "px-2.5 text-left text-[10px] tracking-wider" : "px-0 text-[9px] tracking-[0.04em]")}>Manage</span>
            {MANAGE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  title={t(item.tKey)}
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "mx-0.5 flex h-10 w-[calc(100%-0.25rem)] items-center gap-2 rounded-lg text-sm font-medium transition-colors", isOpen ? "justify-start px-2" : "justify-center px-0",
                    "text-muted-foreground hover:text-foreground hover:bg-primary/20 hover:ring-1 hover:ring-inset hover:ring-primary/25",
                  )}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center"><Icon className="size-4 shrink-0" aria-hidden="true" /></span>
                  <span className={cn("truncate whitespace-nowrap transition-opacity duration-100", isOpen ? "min-w-0 flex-1" : "w-0 flex-none overflow-hidden")} style={{ opacity: isOpen ? 1 : 0 }}>{t(item.tKey)}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </ScrollArea>
    </aside>
  );
}

