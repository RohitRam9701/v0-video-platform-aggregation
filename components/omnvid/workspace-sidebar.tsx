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
 *   • Browse detail  — the active category's subcategories + related terms
 *                      (shown on the Browse tab, below the nav)
 *   • Manage         — Profiles & family, Library, Sections, AI customization,
 *                      API keys, Adult Mode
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
  KeyRound,
  Plus,
  Radio,
  Save,
  Satellite,
  ShieldAlert,
  ShieldCheck,
  Tv,
  Upload,
  Users,
  X,
  Globe,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  addCustomSubcategory,
  addCustomTopic,
  removeCustomCategory,
  resolveCategory,
} from "@/lib/categories";
import { GLOBAL_AI_PERSONA } from "@/lib/ai-customize";
import { cn } from "@/lib/utils";
import type { Platform } from "@/lib/platforms";
import { ADULT_CATEGORIES, adultCategoryById } from "@/lib/adult-categories";
import { filterSitesByCategory, validAdultSites, type AdultSite } from "@/lib/adult-sites";
import { COUNTRIES as COUNTRIES_OPTIONS } from "@/lib/countries";

interface WorkspaceSidebarProps {
  isOpen: boolean;
  activeTab: string;
  onSelectTab: (value: string) => void;
  adult: boolean;
  selectedCountry: string;
  onSelectCountry: (code: string) => void;
  onBrowsePlatform: (platform: Platform) => void;
  onOpenProfileManager: () => void;
  onOpenLibrary: () => void;
  onOpenSections: () => void;
  onOpenAi: () => void;
  onOpenApiKeys: () => void;
  onOpenAdult: () => void;
  onOpenChannelName: () => void;
}

/** Nav item definition for the rail. */
interface NavItem {
  value: string;
  label: string;
  icon: typeof LayoutGrid;
  group: "nav" | "manage";
}

const NAV_ITEMS: NavItem[] = [
  { value: "browse", label: "Browse", icon: LayoutGrid, group: "nav" },
  { value: "history", label: "History", icon: Clock, group: "nav" },
  { value: "playlists", label: "Playlists", icon: ListVideo, group: "nav" },
  { value: "watch-later", label: "Watch later", icon: Save, group: "nav" },
  { value: "liked", label: "Liked videos", icon: Heart, group: "nav" },
  { value: "my-videos", label: "Your videos", icon: Upload, group: "nav" },
  { value: "platforms", label: "Platforms", icon: Tv, group: "nav" },
  { value: "discover", label: "Discover", icon: Satellite, group: "nav" },
];

const MANAGE_ITEMS: NavItem[] = [
  { value: "manage:profiles", label: "Profiles & family", icon: Users, group: "manage" },
  { value: "manage:library", label: "Library", icon: BookOpen, group: "manage" },
  { value: "manage:sections", label: "Sections", icon: Bookmark, group: "manage" },
  { value: "manage:ai", label: "AI customization", icon: Bot, group: "manage" },
  { value: "manage:keys", label: "API keys", icon: KeyRound, group: "manage" },
  { value: "manage:adult", label: "Adult Mode", icon: ShieldAlert, group: "manage" },
];

export function WorkspaceSidebar({
  isOpen,
  activeTab,
  onSelectTab,
  adult,
  selectedCountry,
  onSelectCountry,
  onBrowsePlatform,
  onOpenProfileManager,
  onOpenLibrary,
  onOpenSections,
  onOpenAi,
  onOpenApiKeys,
  onOpenAdult,
  onOpenChannelName,
}: WorkspaceSidebarProps) {
  const { activeProfile, activeCategory, setActiveCategory, refresh } = useOmnvid();
  const [activeSub, setActiveSub] = useState<string | null>(null);
  const [subName, setSubName] = useState("");
  const [topicName, setTopicName] = useState("");

  // In Adult Mode the rail serves adult content — same framework, adult sources.
  if (adult) {
    return (
      <AdultNavRail
        isOpen={isOpen}
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        onOpenProfileManager={onOpenProfileManager}
        onOpenLibrary={onOpenLibrary}
        onOpenSections={onOpenSections}
        onOpenAi={onOpenAi}
        onOpenApiKeys={onOpenApiKeys}
        onOpenAdult={onOpenAdult}
        onOpenChannelName={onOpenChannelName}
      />
    );
  }

  const category =
    activeCategory !== "all"
      ? resolveCategory(activeProfile.id, activeCategory)
      : undefined;
  const isCustomCategory = Boolean(
    (category as { custom?: boolean } | undefined)?.custom,
  );

  const handleAddSub = () => {
    if (!category) return;
    setSubName("");
    try {
      const sub = addCustomSubcategory(activeProfile.id, category.id, subName);
      refresh();
      setActiveSub(sub.id);
    } catch {
      /* validation error — ignore for smooth UX */
    }
  };
  const handleAddTopic = () => {
    if (!category || !activeSub) return;
    setTopicName("");
    try {
      addCustomTopic(activeProfile.id, category.id, activeSub, topicName);
      refresh();
    } catch {
      /* validation error — ignore for smooth UX */
    }
  };
  const handleRemoveCategory = () => {
    if (!category) return;
    removeCustomCategory(activeProfile.id, category.id);
    setActiveCategory("all");
    setActiveSub(null);
    refresh();
  };

  const terms = activeSub
    ? category?.subcategories.find((s) => s.id === activeSub)?.topics ?? []
    : category?.subcategories.flatMap((s) => s.topics) ?? [];

  const handleNav = (value: string) => {
    if (value.startsWith("manage:")) {
      switch (value) {
        case "manage:profiles":
          onOpenProfileManager();
          break;
        case "manage:library":
          onOpenLibrary();
          break;
        case "manage:sections":
          onOpenSections();
          break;
        case "manage:ai":
          onOpenAi();
          break;
        case "manage:keys":
          onOpenApiKeys();
          break;
        case "manage:adult":
          onOpenAdult();
          break;
      }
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
        "flex w-0 shrink-0 flex-col overflow-hidden border-r border-border bg-card/30 transition-[width] duration-200",
        isOpen && "w-60 lg:w-64 xl:w-72",
      )}
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-1 px-3 py-3">
          {/* Your channel */}
          <button
            type="button"
            onClick={onOpenChannelName}
            className="flex items-center gap-2.5 rounded-lg border border-border bg-card/50 p-2.5 text-left transition-colors hover:bg-accent"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-primary/15 text-lg">
              {activeProfile.avatar}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Your channel
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                {activeProfile.channelName}
              </span>
            </div>
            <span className="ml-auto text-muted-foreground">
              <Pencil className="size-3.5" />
            </span>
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
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Browse detail — the active category's subcategories + terms.
              Shown on the Browse tab so the category context stays with the nav. */}
          {activeTab === "browse" && (
            <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
              {!category ? (
                <div className="flex flex-col gap-1.5 px-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Browse
                  </span>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Pick a category to see its subcategories and related terms.
                  </p>
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Bot className="size-3" />
                    {GLOBAL_AI_PERSONA.slice(0, 50)}…
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: category.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-sm font-semibold text-foreground">
                        {category.name}
                      </span>
                      {isCustomCategory && (
                        <button
                          type="button"
                          onClick={handleRemoveCategory}
                          className="ml-auto flex shrink-0 items-center gap-1 rounded px-1 py-0.5 text-[10px] font-medium text-destructive hover:bg-destructive/10"
                        >
                          <X className="size-3" />
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="line-clamp-3 text-[11px] leading-relaxed text-muted-foreground">
                      {category.description}
                    </p>
                  </div>

                  {/* Subcategories */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Subcategories
                    </span>
                    <div className="flex flex-col gap-1">
                      {category.subcategories.map((sub) => {
                        const isActive = activeSub === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => setActiveSub(isActive ? null : sub.id)}
                            className={cn(
                              "truncate rounded-md border px-1.5 py-1 text-left text-[11px] font-medium transition-colors",
                              isActive
                                ? "border-primary/40 bg-primary/10 text-primary"
                                : "border-border bg-background text-muted-foreground hover:bg-accent",
                            )}
                          >
                            {sub.name}
                          </button>
                        );
                      })}
                      {isCustomCategory && (
                        <button
                          type="button"
                          onClick={handleAddSub}
                          className="flex items-center gap-1 rounded-md border border-dashed px-1.5 py-1 text-[11px] font-medium text-primary hover:bg-accent"
                        >
                          <Plus className="size-3" />
                          Add
                        </button>
                      )}
                      {category.subcategories.length === 0 && !isCustomCategory && (
                        <span className="text-[11px] text-muted-foreground">
                          None yet.
                        </span>
                      )}
                    </div>
                    {isCustomCategory && subName && (
                      <div className="mt-1 flex flex-col gap-1">
                        <Input
                          value={subName}
                          onChange={(e) => setSubName(e.target.value)}
                          placeholder="Subcategory"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleAddSub();
                          }}
                          className="h-6 text-[11px]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleAddSub}
                          className="h-6 px-2 py-0 text-[11px]"
                        >
                          Add
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Related terms — placed below subcategories */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Related terms
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {terms.map((topic) => (
                        <span
                          key={topic}
                          className="rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] text-muted-foreground"
                        >
                          {topic}
                        </span>
                      ))}
                      {isCustomCategory && activeSub && (
                        <button
                          type="button"
                          onClick={handleAddTopic}
                          className="flex items-center gap-1 rounded-md border border-dashed px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-accent"
                        >
                          <Plus className="size-3" />
                          Add
                        </button>
                      )}
                    </div>
                    {terms.length === 0 && (
                      <span className="text-[11px] text-muted-foreground">
                        {activeSub ? "No terms yet." : "Pick a subcategory."}
                      </span>
                    )}
                    {isCustomCategory && activeSub && (
                      <div className="mt-1 flex flex-col gap-1">
                        <Input
                          value={topicName}
                          onChange={(e) => setTopicName(e.target.value)}
                          placeholder="Term"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleAddTopic();
                          }}
                          className="h-6 text-[11px]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleAddTopic}
                          className="h-6 px-2 py-0 text-[11px]"
                        >
                          Add
                        </Button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Manage */}
          <nav aria-label="Management" className="flex flex-col gap-0.5 pt-3">
            <span className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Manage
            </span>
            {MANAGE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => handleNav(item.value)}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Country selector (Browse source) */}
          <div className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
            <label className="flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Globe className="size-3" />
              Country
            </label>
            <select
              aria-label="Browse country"
              value={selectedCountry}
              onChange={(event) => onSelectCountry(event.target.value)}
              className="h-8 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="GLOBAL">Global</option>
              {COUNTRIES_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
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
  onOpenProfileManager,
  onOpenLibrary,
  onOpenSections,
  onOpenAi,
  onOpenApiKeys,
  onOpenAdult,
  onOpenChannelName,
}: {
  isOpen: boolean;
  activeTab: string;
  onSelectTab: (value: string) => void;
  onOpenProfileManager: () => void;
  onOpenLibrary: () => void;
  onOpenSections: () => void;
  onOpenAi: () => void;
  onOpenApiKeys: () => void;
  onOpenAdult: () => void;
  onOpenChannelName: () => void;
}) {
  const { activeProfile, adultCategory, setAdultCategory } = useOmnvid();
  const active = adultCategoryById(adultCategory) ?? ADULT_CATEGORIES[0];
  const sites = filterSitesByCategory(validAdultSites(), adultCategory);

  const adultNav = NAV_ITEMS.map((item) =>
    item.value === "browse" ? { ...item, label: "Browse" } : item,
  );

  const handleNav = (value: string) => {
    if (value.startsWith("manage:")) {
      switch (value) {
        case "manage:profiles":
          onOpenProfileManager();
          break;
        case "manage:library":
          onOpenLibrary();
          break;
        case "manage:sections":
          onOpenSections();
          break;
        case "manage:ai":
          onOpenAi();
          break;
        case "manage:keys":
          onOpenApiKeys();
          break;
        case "manage:adult":
          onOpenAdult();
          break;
      }
      return;
    }
    onSelectTab(value);
  };

  return (
    <aside
      aria-label="Adult mode navigation"
      className={cn(
        "flex w-0 shrink-0 flex-col overflow-hidden border-r border-border bg-card/30 transition-[width] duration-200",
        isOpen && "w-60 lg:w-64 xl:w-72",
      )}
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-1 px-3 py-3">
          {/* Your channel (adult) */}
          <button
            type="button"
            onClick={onOpenChannelName}
            className="flex items-center gap-2.5 rounded-lg border border-border bg-card/50 p-2.5 text-left transition-colors hover:bg-accent"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-primary/15 text-lg">
              {activeProfile.avatar}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Your channel
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                {activeProfile.channelName}
              </span>
            </div>
            <span className="ml-auto flex size-5 items-center justify-center rounded-md" style={{ backgroundColor: "#E11D4826", color: "#E11D48" }}>
              <ShieldCheck className="size-3" />
            </span>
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
                  onClick={() => handleNav(item.value)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors",
                    activeTabMatch
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Browse detail — adult categories + sites */}
          {activeTab === "browse" && (
            <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Adult categories
                </span>
                <div className="flex flex-col gap-1">
                  {ADULT_CATEGORIES.map((cat) => {
                    const isActive = adultCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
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
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{cat.label}</span>
                      </button>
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
            <span className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Manage
            </span>
            {MANAGE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => handleNav(item.value)}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </ScrollArea>
    </aside>
  );
}

