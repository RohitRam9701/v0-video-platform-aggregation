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
  Satellite,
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
import { ADULT_CATEGORIES, ADULT_CATEGORY_ALL, adultCategoryById, adultSubcategoryById, adultParentOfSubcategory } from "@/lib/adult-categories";
import { filterSitesByCategory, validAdultSites, type AdultSite } from "@/lib/adult-sites";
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
  { value: "browse", tKey: "Browse Feed", icon: LayoutGrid, group: "nav" },
  { value: "platforms", tKey: "Explore platforms", icon: Tv, group: "nav" },
  { value: "discover", tKey: "Atlas Discovery Agent", icon: Satellite, group: "nav" },
  { value: "liked", tKey: "Liked videos", icon: Heart, group: "nav" },
  { value: "watch-later", tKey: "Library", icon: BookOpen, group: "nav" },
  { value: "my-videos", tKey: "Your videos", icon: Upload, group: "nav" },
  { value: "community-videos", tKey: "Community videos", icon: Users, group: "nav" },
  { value: "master-player", tKey: "Master Player", icon: PlaySquare, group: "nav" },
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
        "flex shrink-0 flex-col overflow-hidden border-r border-border bg-card/30 transition-[width] duration-200",
        isOpen ? "w-60 lg:w-64 xl:w-72" : "w-14",
      )}
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className={cn("flex min-h-full flex-col gap-1 py-3", isOpen ? "px-3" : "px-1.5")}>
          <div className={cn("flex h-11 items-center gap-2 rounded-lg border border-border bg-card/50", isOpen ? "px-2" : "justify-center px-0")}>
            <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10">
              {activeChannel?.avatar ? <AvatarVisual value={activeChannel.avatar} className="size-full" /> : <Tv className="size-4 text-muted-foreground" />}
            </span>
            {isOpen && <div className="min-w-0 flex-1"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Active channel</p><p className="truncate text-xs font-semibold">{activeChannel?.name ?? "No channel selected"}</p></div>}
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
                  {isOpen && index === 0 && <span className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Discover</span>}
                  {isOpen && index === 3 && <span className="mt-3 px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Your space</span>}
                  <button
                  type="button"
                  aria-current={active ? "page" : undefined}
                  title={t(item.tKey)}
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "flex h-10 items-center gap-2.5 rounded-lg transition-colors",
                    isOpen ? "px-2.5 text-sm font-medium" : "justify-center w-full px-0",
                    active
                      ? "bg-primary/15 text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-primary/15",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {isOpen && <span className="truncate">{t(item.tKey)}</span>}
                  </button>
                </div>
              );
            })}
          </nav>

          {/* Manage */}
          <nav aria-label="Management" className="flex flex-col gap-0.5 pt-3">
            {isOpen && (
              <span className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Manage
              </span>
            )}
            {MANAGE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  title={t(item.tKey)}
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "flex h-10 items-center gap-2.5 rounded-lg transition-colors",
                    isOpen ? "px-2.5 text-sm font-medium" : "justify-center w-full px-0",
                    "text-muted-foreground hover:text-foreground hover:bg-primary/15",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {isOpen && <span className="truncate">{t(item.tKey)}</span>}
                </button>
              );
            })}
          </nav>
          <div className={cn("mt-auto border-t border-border pt-3", isOpen ? "px-1" : "px-0")}>
            <button type="button" title={activeProfile.name + " · Profiles & account"} onClick={() => handleNav("manage:profiles")}
              className={cn("flex h-10 w-full items-center gap-2.5 rounded-lg transition-colors hover:bg-primary/15", isOpen ? "px-2.5 text-sm" : "justify-center", activeTab === "manage:profiles" ? "bg-primary/15 text-foreground" : "text-muted-foreground")}>
              <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10"><AvatarVisual value={activeProfile.avatar} className="size-full" /></span>
              {isOpen && <span className="truncate">{activeProfile.name} · Profiles</span>}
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
  const { activeProfile, adultCategory, setAdultCategory, refresh } = useOmnvid();
  const { t } = useTranslation(activeProfile.language);
  const active = (() => {
    if (!adultCategory || adultCategory === "all") return { id: "all", label: "All", color: "#888" };
    const cat = adultCategoryById(adultCategory);
    if (cat) return { id: cat.id, label: cat.name, color: cat.color };
    const parent = adultParentOfSubcategory(adultCategory);
    const sub = adultSubcategoryById(adultCategory);
    return { id: adultCategory, label: sub?.name ?? adultCategory, color: parent?.color ?? "#888" };
  })();
  const sites = filterSitesByCategory(validAdultSites(), adultCategory);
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
        "flex shrink-0 flex-col overflow-hidden border-r border-border bg-card/30 transition-[width] duration-200",
        isOpen ? "w-60 lg:w-64 xl:w-72" : "w-14",
      )}
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className={cn("flex min-h-full flex-col gap-1 py-3", isOpen ? "px-3" : "px-1.5")}>
          <div className={cn("flex h-11 items-center gap-2 rounded-lg border border-border bg-card/50", isOpen ? "px-2" : "justify-center px-0")}>
            <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10">{activeAdultChannel?.avatar ? <AvatarVisual value={activeAdultChannel.avatar} className="size-full" /> : <Tv className="size-4" />}</span>
            {isOpen && <div className="min-w-0 flex-1"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Active channel</p><p className="truncate text-xs font-semibold">{activeAdultChannel?.name ?? "No channel selected"}</p></div>}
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
                  {isOpen && index === 0 && <span className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Discover</span>}
                  {isOpen && index === 3 && <span className="mt-3 px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Your space</span>}
                <button
                  type="button"
                  aria-current={activeTabMatch ? "page" : undefined}
                  title={t(item.tKey)}
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "flex h-10 items-center gap-2.5 rounded-lg transition-colors",
                    isOpen ? "px-2.5 text-sm font-medium" : "justify-center w-full px-0",
                    activeTabMatch
                      ? "bg-primary/15 text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-primary/15",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {isOpen && <span className="truncate">{t(item.tKey)}</span>}
                </button>
                </div>
              );
            })}
          </nav>

          {/* Browse detail — Unrestricted categories + sites (only when expanded) */}
          {isOpen && activeTab === "browse" && (
            <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Unrestricted categories
                </span>
                <div className="flex flex-col gap-1">
                  {/* Virtual "All" filter */}
                  {(() => {
                    const isActive = adultCategory === ADULT_CATEGORY_ALL || !adultCategory;
                    return (
                      <button
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setAdultCategory(ADULT_CATEGORY_ALL)}
                        className={cn(
                          "flex items-center gap-1.5 truncate rounded-md border px-1.5 py-1 text-left text-[11px] font-medium transition-colors",
                          isActive
                            ? "border-emerald-600 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                            : "border-border bg-background text-muted-foreground hover:bg-accent",
                        )}
                      >
                        <span
                          className="size-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: "#888" }}
                          aria-hidden="true"
                        />
                        <span className="truncate">All</span>
                      </button>
                    );
                  })()}
                  {ADULT_CATEGORIES.map((cat) => {
                    const isActive = adultCategory === cat.id;
                    const parentColor = cat.color;
                    return (
                      <div key={cat.id} className="flex flex-col gap-1">
                        <button
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setAdultCategory(cat.id)}
                          className={cn(
                            "flex items-center gap-1.5 truncate rounded-md border px-1.5 py-1 text-left text-[11px] font-medium transition-colors",
                            isActive
                              ? "border-primary/40 bg-primary/10 text-primary"
                              : "border-border bg-background text-muted-foreground hover:bg-accent",
                          )}
                        >
                          <span
                            className="size-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: parentColor }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{cat.name}</span>
                        </button>
                        {/* Subcategories of the active top-level (or of the parent of a selected subcategory) */}
                        {(adultParentOfSubcategory(adultCategory)?.id ?? adultCategoryById(adultCategory)?.id) === cat.id &&
                          cat.subcategories.map((sub) => {
                            const subActive = adultCategory === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                aria-pressed={subActive}
                                onClick={() => setAdultCategory(sub.id)}
                                className={cn(
                                  "flex items-center gap-1.5 truncate rounded-md border px-1.5 py-1 pl-4 text-left text-[11px] font-medium transition-colors",
                                  subActive
                                    ? "border-primary/40 bg-primary/10 text-primary"
                                    : "border-border bg-background text-muted-foreground hover:bg-accent",
                                )}
                              >
                                <span
                                  className="size-1 shrink-0 rounded-full"
                                  style={{ backgroundColor: parentColor }}
                                  aria-hidden="true"
                                />
                                <span className="truncate">{sub.name}</span>
                              </button>
                            );
                          })}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Sites · {sites.length}
                </span>
                <div className="flex flex-col gap-1">
                  {sites.length === 0 ? (
                    <span className="text-[11px] text-muted-foreground">
                      No sites in this category.
                    </span>
                  ) : (
                    sites.map((site: AdultSite) => (
                      <button
                        key={site.id}
                        type="button"
                        onClick={() => {
                          if (typeof window !== "undefined") {
                            window.open(site.url, "_blank", "noopener,noreferrer");
                          }
                        }}
                        className="flex items-center gap-1.5 truncate rounded-md border border-border bg-background px-1.5 py-1 text-left text-[11px] text-muted-foreground hover:bg-accent"
                      >
                        <ExternalLink className="size-3 shrink-0" />
                        <span className="truncate">{site.name}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Manage */}
          <nav aria-label="Management" className="flex flex-col gap-0.5 pt-3">
            {isOpen && (
              <span className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Manage
              </span>
            )}
            {MANAGE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  title={t(item.tKey)}
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "flex h-10 items-center gap-2.5 rounded-lg transition-colors",
                    isOpen ? "px-2.5 text-sm font-medium" : "justify-center w-full px-0",
                    "text-muted-foreground hover:text-foreground hover:bg-primary/15",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {isOpen && <span className="truncate">{t(item.tKey)}</span>}
                </button>
              );
            })}
          </nav>
        </div>
      </ScrollArea>
    </aside>
  );
}

