"use client";

/**
 * Browse-by-subject category navigation.
 *
 * This is the single, unified way to browse OmniVid: a rail of subject
 * categories (Education & Learning, Science & Technology, …). Selecting a
 * category expands a panel showing its subcategories and related topics.
 * Users can add their own custom categories (and subcategories/topics) via
 * the "Custom" builder. The category rail IS the workspace — there is no
 * separate workspace-switching step.
 *
 * Layout mirrors the provided mockup: a horizontal (default) or vertical
 * category rail, with an expand panel and a custom builder.
 */

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  addCustomCategory,
  getCategories,
  type CategorySubject,
} from "@/lib/categories";
import type { Profile } from "@/lib/profile-store";

interface CategoryNavigationProps {
  profile: Profile;
  /** Currently selected category id, or "all". */
  activeCategory: string;
  onSelectCategory: (categoryId: string) => void;
  /** Vertical layout when true (rail on the left), horizontal when false. */
  vertical?: boolean;
  /** Pin the category rail to the top so it stays visible while scrolling. */
  stickyRail?: boolean;
  onRefresh?: () => void;
}

export function CategoryNavigation({
  profile,
  activeCategory,
  onSelectCategory,
  vertical = false,
  stickyRail = true,
  onRefresh,
}: CategoryNavigationProps) {
  const [builderOpen, setBuilderOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customError, setCustomError] = useState("");

  const categories = useMemo(() => getCategories(profile.id), [profile.id]);

  // Selecting a category just sets the active browse context. The category
  // detail (subcategories + topics) is merged into the Browse header panel,
  // so there is no separate expand panel taking up space.
  const selectCategory = (id: string) => {
    onSelectCategory(id);
  };

  const handleAddCustom = () => {
    setCustomError("");
    try {
      const created = addCustomCategory(profile.id, customName);
      setCustomName("");
      setBuilderOpen(false);
      onRefresh?.();
      selectCategory(created.id);
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : "Failed to add category.");
    }
  };

  return (
    <div
      aria-label="Category navigation"
      className={cn(
        "mx-3 mt-2 mb-1 flex min-w-0 flex-col gap-1",
        vertical ? "w-auto" : "w-auto",
      )}
    >
      {/* Category rail */}
      <nav
        aria-label="Video categories"
        className={cn(
          "flex gap-2 overflow-x-auto rounded-2xl border border-border/70 bg-card/85 p-2 shadow-lg shadow-black/10 backdrop-blur-xl",
          vertical ? "flex-col overflow-visible" : cn("flex-row whitespace-nowrap", stickyRail && "sticky top-0 z-40"),
        )}
      >
        {/* "All" reset — returns to browsing every video across all subjects */}
        <button
          type="button"
          aria-pressed={activeCategory === "all"}
          onClick={() => {
            onSelectCategory("all");
          }}
          className={cn(
            "flex flex-shrink-0 items-center gap-1.5 rounded-none border-b-2 px-3 py-2 text-xs font-semibold transition-colors",
            vertical ? "w-full justify-start" : "",
            activeCategory === "all"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          <span aria-hidden="true">🌍</span>
          <span className="truncate">All</span>
        </button>

        {categories.map((category) => {
          const isActive = activeCategory === category.id;
          return (
            <button
              key={category.id}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => selectCategory(category.id)}
              className={cn(
                "flex flex-shrink-0 items-center gap-1.5 rounded-none border-b-2 px-3 py-2 text-xs font-semibold transition-colors",
                vertical ? "w-full justify-start" : "",
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <span aria-hidden="true">{category.icon}</span>
              <span className="truncate">{category.name}</span>
            </button>
          );
        })}

        {/* Custom builder trigger */}
        <button
          type="button"
          onClick={() => setBuilderOpen((v) => !v)}
          className={cn(
            "flex flex-shrink-0 items-center gap-1 rounded-none border-b-2 border-dashed border-transparent px-3 py-2 text-xs font-semibold text-primary transition-colors hover:border-primary",
            vertical ? "w-full justify-start" : "",
          )}
        >
          <Plus className="size-4" />
          <span>Custom</span>
        </button>
      </nav>

      {/* Custom builder */}
      {builderOpen && (
        <div className="mt-2 rounded-lg border border-border bg-card/40 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold">＋ Create your own category</span>
            <button
              type="button"
              onClick={() => setBuilderOpen(false)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Close custom builder"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <div className="flex gap-2">
            <Input
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Enter a custom category name"
              maxLength={48}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddCustom();
              }}
            />
            <Button type="button" size="sm" onClick={handleAddCustom} className="shrink-0">
              <Plus className="size-3.5" />
              Add
            </Button>
          </div>
          {customError && <p className="mt-2 text-xs text-destructive">{customError}</p>}
          <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
            Your category will be added to this navigation. You can then add subcategories and
            topics.
          </p>
        </div>
      )}

    </div>
  );
}

/** Compact horizontal category selector for compact bars. */
export function CategoryChipsBar({
  categories,
  activeCategory,
  onSelect,
}: {
  categories: CategorySubject[];
  activeCategory: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex gap-1.5 overflow-x-auto whitespace-nowrap">
      <button
        type="button"
        onClick={() => onSelect("all")}
        className={cn(
          "flex-shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
          activeCategory === "all"
            ? "border-primary bg-primary/10 text-primary"
            : "border-border text-muted-foreground hover:bg-accent",
        )}
      >
        All
      </button>
      {categories.map((category) => {
        const active = activeCategory === category.id;
        return (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelect(category.id)}
            className={cn(
              "flex flex-shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
              active
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:bg-accent",
            )}
          >
            <span aria-hidden="true">{category.icon}</span>
            {category.name}
          </button>
        );
      })}
    </div>
  );
}

/** Icon used for a chevron in expandable rows. */
export function ExpandChevron({ open }: { open: boolean }) {
  return open ? (
    <ChevronDown className="size-3.5" />
  ) : (
    <ChevronRight className="size-3.5" />
  );
}

/** A single selectable chip in a cascading slider rail. */
export interface SliderItem {
  id: string;
  label: string;
  icon?: string;
}

/**
 * A compact, highlighted cascading-navigation section — the same "slider" chip
 * format as the category rail. Unlike the category rail (a plain horizontal
 * rail), each level is a single highlighted row: a tinted background band with
 * a primary left accent bar, the section heading as a prominent pill on the
 * LEFT, and the selectable options filling the RIGHT side (same line) — so the
 * heading never stacks above the options and the cascade stays space-efficient.
 *
 * Reused for subcategories, related terms and sub-related terms so the
 * cascading navigation (category → subcategory → related terms → sub-related
 * terms) is visually consistent and each level clearly stands out. Each level
 * only renders once the level above it has been selected, so the sections
 * appear in sequence rather than all at once.
 */
export function CategorySlider({
  items,
  activeId,
  onSelect,
  label,
  emptyText,
  level = "subcategory",
}: {
  items: SliderItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  label?: string;
  emptyText?: string;
  /** Visual level in the cascade. "subcategory" is a touch smaller than the
   *  category rail; "related" is smaller than subcategories; "subRelated"
   *  is smaller than related — so the font scales down through the
   *  hierarchy: categories > subcategories > related terms > sub-related. */
  level?: "subcategory" | "related" | "subRelated";
}) {
  // Font + padding scale down through the cascade for an efficient, hierarchical
  // layout: categories (text-xs) > subcategories (text-[11px]) > related
  // (text-[10px]) > sub-related (text-[9px]).
  const chipFont =
    level === "subRelated" ? "text-[9px]" : level === "related" ? "text-[10px]" : "text-[11px]";
  const chipPad =
    level === "subRelated" ? "px-1.5 py-0.5" : level === "related" ? "px-2 py-0.5" : "px-2.5 py-1";
  const chipGap = level === "subRelated" ? "gap-0.5" : level === "related" ? "gap-1" : "gap-1.5";
  const labelSize =
    level === "subRelated" ? "text-[8px]" : level === "related" ? "text-[9px]" : "text-[10px]";
  const emptySize =
    level === "subRelated" ? "text-[9px]" : level === "related" ? "text-[10px]" : "text-[11px]";
  return (
    <div className="mx-3 my-1 flex items-center gap-2 rounded-xl border border-border/70 bg-card/75 px-3 py-2 shadow-sm shadow-black/5 backdrop-blur-xl">
      {label && (
        <span
          className={`shrink-0 rounded-lg bg-background/70 px-2 py-1 font-bold uppercase tracking-wider text-foreground ${labelSize}`}
        >
          {label}
        </span>
      )}
      {items.length === 0 ? (
        emptyText ? (
          <span className={`rounded-lg bg-background/50 px-2 py-1 ${emptySize} text-muted-foreground`}>{emptyText}</span>
        ) : null
      ) : (
        <nav
          aria-label={label ?? "Selection"}
          className="flex flex-1 items-center gap-1 overflow-x-auto whitespace-nowrap"
        >
          {items.map((item) => {
            const active = activeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(item.id)}
                className={cn(
                  `flex flex-shrink-0 items-center rounded-lg border font-semibold transition-colors ${chipFont} ${chipPad} ${chipGap}`,
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {item.icon && <span aria-hidden="true">{item.icon}</span>}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
