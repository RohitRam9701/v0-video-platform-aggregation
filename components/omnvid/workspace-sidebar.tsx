"use client";

/**
 * Left navigation rail.
 *
 * This is the single hub for everything about the user's own channel and the
 * app's navigation — modelled on the YouTube left menu. It is always visible
 * (not just on the Browse tab) and holds:
 *
 *   • Your channel   — profile identity + editable channel name
 *   • Navigation     — Browse, History, Playlists, Watch later, Liked videos,
 *                      Your videos, Platforms, Discover
 *   • Manage         — Profiles & family, Library, Sections, AI customization,
 *                      Adult Mode
 *
 * The top bar is deliberately minimal (OmniVid name + search + upload); all
 * other controls live here so the search bar gets room and the sidebar is
 * used properly.
 */

import { useState } from "react";
import {
  Bot,
  Bookmark,
  BookOpen,
  Clapperboard,
  Clock,
  ExternalLink,
  Heart,
  LayoutGrid,
  ListVideo,
  Radio,
  Save,
  Satellite,
  ShieldAlert,
  ShieldCheck,
  Tv,
  Upload,
  Users,
  Pencil,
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
import { getActiveChannel } from "@/lib/profile-store";
import { getActiveMode } from "@/lib/adult-mode";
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
  onOpenChannelName: () => void;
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
  { value: "browse", tKey: "nav.browse", icon: LayoutGrid, group: "nav" },
  { value: "history", tKey: "nav.history", icon: Clock, group: "nav" },
  { value: "playlists", tKey: "nav.playlists", icon: ListVideo, group: "nav" },
  { value: "watch-later", tKey: "nav.watchLater", icon: Save, group: "nav" },
  { value: "liked", tKey: "nav.liked", icon: Heart, group: "nav" },
  { value: "my-videos", tKey: "nav.myVideos", icon: Upload, group: "nav" },
  { value: "clips", tKey: "nav.clips", icon: Clapperboard, group: "nav" },
  { value: "platforms", tKey: "nav.platforms", icon: Tv, group: "nav" },
  { value: "discover", tKey: "nav.discover", icon: Satellite, group: "nav" },
];

const MANAGE_ITEMS: NavItem[] = [
  { value: "manage:profiles", tKey: "manage.profiles", icon: Users, group: "manage" },
  { value: "manage:library", tKey: "manage.library", icon: BookOpen, group: "manage" },
  { value: "manage:sections", tKey: "manage.sections", icon: Bookmark, group: "manage" },
  { value: "manage:ai", tKey: "manage.ai", icon: Bot, group: "manage" },
  { value: "manage:adult", tKey: "manage.adult", icon: ShieldAlert, group: "manage" },
];

export function WorkspaceSidebar({
  isOpen,
  activeTab,
  onSelectTab,
  adult,
  onBrowsePlatform,
  onOpenChannelName,
  onOpenClips,
}: WorkspaceSidebarProps) {
  const { activeProfile } = useOmnvid();
  const { t } = useTranslation(activeProfile.language);
  // In Adult Mode the rail serves adult content — same framework, adult sources.
  if (adult) {
    return (
      <AdultNavRail
        isOpen={isOpen}
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        onOpenClips={onOpenClips}
        onOpenChannelName={onOpenChannelName}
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
    // "Clips" opens the Browse tab's Short-videos > My-clips view.
    if (value === "clips") {
      onOpenClips();
      return;
    }
    // Nav items switch the main-frame tab. "platforms" just opens the
    // Platforms tab (a specific platform is selected separately via
    // onBrowsePlatform); the browse platform selection is left untouched.
    onSelectTab(value);
  };

  return (
    <aside
      aria-label="Main navigation"
      className={cn(
        "flex shrink-0 flex-col overflow-hidden border-r border-border bg-card/30 transition-[width] duration-200",
        isOpen ? "w-60 lg:w-64 xl:w-72" : "w-14",
      )}
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-1 px-3 py-3">
          {/* Your channel — collapsed rail shows just the avatar so the user
              can still see whose profile is active. */}
          <button
            type="button"
            onClick={onOpenChannelName}
            className={cn(
              "flex items-center gap-2.5 rounded-lg border border-border bg-card/50 text-left transition-colors hover:bg-accent",
              isOpen ? "p-2.5" : "justify-center",
            )}
          >
            <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-primary/15 text-lg", isOpen ? "size-9" : "size-8")}>
              {activeProfile.avatar}
            </span>
            {isOpen && (
              <>
                <div className="flex min-w-0 flex-col">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Your channel
                  </span>
                  <span className="truncate text-sm font-semibold text-foreground">
                    {getActiveChannel(activeProfile.id, "normal")?.name ?? activeProfile.name}
                  </span>
                </div>
                <span className="ml-auto text-muted-foreground">
                  <Pencil className="size-3.5" />
                </span>
              </>
            )}
          </button>

          {/* Navigation */}
          <nav aria-label="Sections" className="flex flex-col gap-0.5 pt-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  title={t(item.tKey)}
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg transition-colors group",
                    isOpen ? "px-2.5 py-1.5 text-sm font-medium" : "justify-center",
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                    isOpen && (active ? "bg-accent" : "hover:bg-accent"),
                  )}
                >
                  <span
                    className={cn(
                      "flex shrink-0 items-center justify-center",
                      isOpen
                        ? "size-4"
                        : cn("rounded-lg p-1.5", active ? "bg-accent" : "group-hover:bg-accent"),
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  {isOpen && <span className="truncate">{t(item.tKey)}</span>}
                </button>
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
                    "flex items-center gap-2.5 rounded-lg transition-colors group",
                    isOpen ? "px-2.5 py-1.5 text-sm font-medium" : "justify-center",
                    cn("text-muted-foreground hover:text-foreground", isOpen && "hover:bg-accent"),
                  )}
                >
                  <span
                    className={cn(
                      "flex shrink-0 items-center justify-center",
                      isOpen ? "size-4" : "rounded-lg p-1.5 group-hover:bg-accent",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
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

/* --------------------------------- Adult rail -------------------------------- */

/**
 * Adult Mode navigation rail — same framework and layout as the normal rail,
 * serving adult content. The nav items route to the adult views; the Browse
 * detail shows the active adult category and its sites.
 */
function AdultNavRail({
  isOpen,
  activeTab,
  onSelectTab,
  onOpenChannelName,
  onOpenClips,
}: {
  isOpen: boolean;
  activeTab: string;
  onSelectTab: (value: string) => void;
  onOpenClips: () => void;
  onOpenChannelName: () => void;
}) {
  const { activeProfile, adultCategory, setAdultCategory } = useOmnvid();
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
      aria-label="Adult mode navigation"
      className={cn(
        "flex shrink-0 flex-col overflow-hidden border-r border-border bg-card/30 transition-[width] duration-200",
        isOpen ? "w-60 lg:w-64 xl:w-72" : "w-14",
      )}
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-1 px-3 py-3">
          {/* Your channel (adult) — collapsed rail shows just the avatar so the
              active profile is still visible. */}
          <button
            type="button"
            onClick={onOpenChannelName}
            className={cn(
              "flex items-center gap-2.5 rounded-lg border border-border bg-card/50 text-left transition-colors hover:bg-accent",
              isOpen ? "p-2.5" : "justify-center",
            )}
          >
            <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-primary/15 text-lg", isOpen ? "size-9" : "size-8")}>
              {activeProfile.avatar}
            </span>
            {isOpen && (
              <>
                <div className="flex min-w-0 flex-col">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Your channel
                  </span>
                  <span className="truncate text-sm font-semibold text-foreground">
                    {getActiveChannel(activeProfile.id, "adult")?.name ?? activeProfile.name}
                  </span>
                </div>
                <span className="ml-auto flex size-5 items-center justify-center rounded-md" style={{ backgroundColor: "#E11D4826", color: "#E11D48" }}>
                  <ShieldCheck className="size-3" />
                </span>
              </>
            )}
          </button>

          {/* Navigation */}
          <nav aria-label="Sections" className="flex flex-col gap-0.5 pt-2">
            {adultNav.map((item) => {
              const Icon = item.icon;
              const activeTabMatch = activeTab === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-current={activeTabMatch ? "page" : undefined}
                  title={t(item.tKey)}
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg transition-colors group",
                    isOpen ? "px-2.5 py-1.5 text-sm font-medium" : "justify-center",
                    activeTabMatch
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                    isOpen && (activeTabMatch ? "bg-accent" : "hover:bg-accent"),
                  )}
                >
                  <span
                    className={cn(
                      "flex shrink-0 items-center justify-center",
                      isOpen
                        ? "size-4"
                        : cn("rounded-lg p-1.5", activeTabMatch ? "bg-accent" : "group-hover:bg-accent"),
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  {isOpen && <span className="truncate">{t(item.tKey)}</span>}
                </button>
              );
            })}
          </nav>

          {/* Browse detail — adult categories + sites (only when expanded) */}
          {isOpen && activeTab === "browse" && (
            <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Adult categories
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
                            ? "border-primary/40 bg-primary/10 text-primary"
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
                    "flex items-center gap-2.5 rounded-lg transition-colors group",
                    isOpen ? "px-2.5 py-1.5 text-sm font-medium" : "justify-center",
                    cn("text-muted-foreground hover:text-foreground", isOpen && "hover:bg-accent"),
                  )}
                >
                  <span
                    className={cn(
                      "flex shrink-0 items-center justify-center",
                      isOpen ? "size-4" : "rounded-lg p-1.5 group-hover:bg-accent",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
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

