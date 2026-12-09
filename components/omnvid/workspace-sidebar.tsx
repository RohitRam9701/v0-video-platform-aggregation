"use client";

/**
 * Left sidebar — the category detail panel.
 *
 * The region selector / country listing moved to the Platforms tab, so this
 * sidebar now hosts the category detail: the active category's identity and
 * its subcategories + related terms. It is deliberately tall and narrow
 * (extended length, reduced width) so it uses the left space efficiently
 * without crowding the feed. Subcategories and terms sit side by side in a
 * two-column grid to save vertical space.
 *
 * Shown on the Browse tab only; other tabs render their own left layout, so
 * this returns null there to give them full width.
 */

import { useState } from "react";
import { Bot, Plus, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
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

interface WorkspaceSidebarProps {
  isOpen: boolean;
  activeTab: string;
  adult: boolean;
  selectedCountry: string;
  onSelectCountry: (code: string) => void;
  onBrowsePlatform: (platform: Platform) => void;
}

export function WorkspaceSidebar({
  isOpen,
  activeTab,
  adult,
  selectedCountry,
  onSelectCountry,
  onBrowsePlatform,
}: WorkspaceSidebarProps) {
  const { activeProfile, activeCategory, setActiveCategory, refresh } = useOmnvid();
  const [activeSub, setActiveSub] = useState<string | null>(null);
  const [subName, setSubName] = useState("");
  const [topicName, setTopicName] = useState("");

  // Browse-only: other tabs own their left layout.
  if (activeTab !== "browse") return null;

  // In Adult Mode the sidebar shows the adult category panel instead — same
  // framework and layout, serving adult content.
  if (adult) {
    return <AdultCategorySidebar isOpen={isOpen} />;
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

  return (
    <aside
      aria-label="Category detail"
      className={cn(
        "flex w-0 shrink-0 flex-col overflow-hidden border-r border-border bg-card/30 transition-[width] duration-200 lg:w-56 xl:w-60",
        isOpen && "w-52 lg:w-56 xl:w-60",
      )}
    >
      {!category ? (
        <div className="flex flex-col gap-2 px-3 py-4">
          <h2 className="text-sm font-bold text-foreground">Browse all videos</h2>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Pick a category to see its subcategories and related terms here.
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Bot className="size-3" />
            {GLOBAL_AI_PERSONA.slice(0, 60)}…
          </p>
        </div>
      ) : (
        <>
          {/* Identity */}
          <div className="shrink-0 px-3 pt-3 pb-2">
            <div className="flex items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: category.color }}
                aria-hidden="true"
              />
              <h2 className="truncate text-sm font-bold text-foreground">
                {category.name}
              </h2>
              {isCustomCategory && (
                <button
                  type="button"
                  onClick={handleRemoveCategory}
                  className="ml-auto flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-destructive hover:bg-destructive/10"
                >
                  <X className="size-3" />
                  Remove
                </button>
              )}
            </div>
            <p className="mt-1.5 line-clamp-4 text-[11px] leading-relaxed text-muted-foreground">
              {category.description}
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Bot className="size-3" />
              {GLOBAL_AI_PERSONA.slice(0, 50)}…
            </p>
          </div>

          {/* Subcategories, then Related terms below (stacked to save width). */}
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-3 px-3 pb-3">
              {/* Subcategories */}
              <div className="flex min-w-0 flex-col gap-1.5">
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
              <div className="flex min-w-0 flex-col gap-1.5">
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
            </div>
          </ScrollArea>
        </>
      )}
    </aside>
  );
}

/**
 * Adult Mode category sidebar — the same framework and layout as the normal
 * category detail panel (tall, narrow, full-height), but serving adult
 * categories. Adult categories are flat, so the panel shows the category list
 * with the active category's sites listed below as the detail.
 */
export function AdultCategorySidebar({ isOpen }: { isOpen: boolean }) {
  const { adultCategory, setAdultCategory, activeProfile } = useOmnvid();
  const active = adultCategoryById(adultCategory) ?? ADULT_CATEGORIES[0];
  const sites = filterSitesByCategory(validAdultSites(), adultCategory);

  return (
    <aside
      aria-label="Adult category detail"
      className={cn(
        "flex w-0 shrink-0 flex-col overflow-hidden border-r border-border bg-card/30 transition-[width] duration-200 lg:w-56 xl:w-60",
        isOpen && "w-52 lg:w-56 xl:w-60",
      )}
    >
      {/* Identity */}
      <div className="shrink-0 px-3 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <span
            className="flex size-6 items-center justify-center rounded-md"
            style={{ backgroundColor: "#E11D4826", color: "#E11D48" }}
            aria-hidden="true"
          >
            <ShieldCheck className="size-3.5" />
          </span>
          <h2 className="truncate text-sm font-bold text-foreground">
            Adult Mode
          </h2>
          <span
            className="ml-auto size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: active.color }}
            aria-hidden="true"
          />
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
          {active.id === "all"
            ? "All adult content across the configured sites."
            : active.label}
        </p>
      </div>

      {/* Categories + Sites below (stacked) */}
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-3 px-3 pb-3">
          {/* Category list */}
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Categories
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

          {/* Sites in the active category — the detail, placed below */}
          <div className="flex min-w-0 flex-col gap-1.5">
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
                    className="truncate rounded-md border border-border bg-background px-1.5 py-1 text-left text-[11px] text-muted-foreground hover:bg-accent"
                  >
                    {site.name}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </ScrollArea>
    </aside>
  );
}
