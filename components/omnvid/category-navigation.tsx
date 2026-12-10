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
  addCustomSubcategory,
  addCustomTopic,
  getCategories,
  removeCustomCategory,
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
        "flex flex-col gap-1",
        vertical ? "w-full" : "w-full",
      )}
    >
      {/* Category rail */}
      <nav
        aria-label="Video categories"
        className={cn(
          "flex gap-1 overflow-x-auto",
          vertical ? "flex-col overflow-visible" : "flex-row whitespace-nowrap",
          stickyRail && !vertical && "sticky top-0 z-20 border-b border-border bg-background/95 px-4 py-2 backdrop-blur",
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
            "flex flex-shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors",
            vertical ? "w-full justify-start" : "",
            activeCategory === "all"
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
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
                "flex flex-shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors",
                vertical ? "w-full justify-start" : "",
                isActive
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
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
            "flex flex-shrink-0 items-center gap-1 rounded-lg border border-dashed px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-accent",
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

/** Subcategory sub-nav — a simple horizontal navigation bar that slides in
 *  just below the category rail once a category is selected. Selecting a
 *  subcategory slides in the related-terms bar beneath it. This sliding,
 *  level-by-level pattern keeps the mainframe compact instead of listing
 *  everything at once. */
export function SubcategoryNavBar({
  category,
  activeSub,
  setActiveSub,
  isCustom,
  subName,
  setSubName,
  onAddSub,
  onRemoveCategory,
}: {
  category: CategorySubject;
  activeSub: string | null;
  setActiveSub: (id: string | null) => void;
  isCustom: boolean;
  subName: string;
  setSubName: (value: string) => void;
  onAddSub: () => void;
  onRemoveCategory: () => void;
}) {
  return (
    <div className="nav-slide-in mt-2 rounded-lg border border-border bg-card/40 p-2.5">
      <div className="mb-2 flex items-center gap-2">
        <span
          aria-hidden="true"
          className="flex size-5 items-center justify-center rounded-md text-sm"
          style={{ backgroundColor: `${category.color}22`, color: category.color }}
        >
          {category.icon}
        </span>
        <span className="truncate text-sm font-semibold text-foreground">
          {category.name}
        </span>
        {isCustom && (
          <button
            type="button"
            onClick={onRemoveCategory}
            className="ml-auto flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-destructive hover:bg-destructive/10"
          >
            <X className="size-3" />
            Remove
          </button>
        )}
      </div>
      <nav aria-label="Subcategories" className="flex gap-1 overflow-x-auto pb-0.5">
        {(category.subcategories ?? []).map((sub) => {
          const isActive = activeSub === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActiveSub(isActive ? null : sub.id)}
              className={cn(
                "flex flex-shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                isActive
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <span
                className="size-1.5 rounded-full"
                style={{ backgroundColor: category.color }}
                aria-hidden="true"
              />
              {sub.name}
            </button>
          );
        })}
        {isCustom && (
          <button
            type="button"
            onClick={onAddSub}
            className="flex flex-shrink-0 items-center gap-1 rounded-lg border border-dashed px-3 py-1.5 text-sm font-medium text-primary hover:bg-accent"
          >
            <Plus className="size-3.5" />
            Sub
          </button>
        )}
        {(category.subcategories?.length ?? 0) === 0 && !isCustom && (
          <span className="text-xs text-muted-foreground">No subcategories.</span>
        )}
      </nav>
      {isCustom && (
        <div className="mt-2 flex items-center gap-2">
          <Input
            value={subName}
            onChange={(e) => setSubName(e.target.value)}
            placeholder="New subcategory"
            className="h-7 text-xs"
            onKeyDown={(e) => {
              if (e.key === "Enter") onAddSub();
            }}
          />
          <Button type="button" size="sm" onClick={onAddSub} className="h-7 shrink-0 px-2 py-0 text-xs">
            Add
          </Button>
        </div>
      )}
    </div>
  );
}

/** Related-terms sub-nav — a horizontal chip navigation bar that slides in
 *  just below the subcategory bar once a subcategory is selected. */
export function RelatedTermsNavBar({
  category,
  subcategory,
  isCustom,
  topicName,
  setTopicName,
  onAddTopic,
}: {
  category: CategorySubject;
  subcategory: { id: string; name: string; topics: string[] };
  isCustom: boolean;
  topicName: string;
  setTopicName: (value: string) => void;
  onAddTopic: () => void;
}) {
  return (
    <div className="nav-slide-in mt-2 rounded-lg border border-border bg-card/40 p-2.5">
      <div className="mb-2 flex items-center gap-2">
        <span
          className="size-1.5 rounded-full"
          style={{ backgroundColor: category.color }}
          aria-hidden="true"
        />
        <span className="text-sm font-semibold text-foreground">{subcategory.name}</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Related terms
        </span>
      </div>
      <nav aria-label="Related terms" className="flex flex-wrap gap-1">
        {(subcategory.topics ?? []).map((topic) => (
          <span
            key={topic}
            className="rounded-md border border-border bg-background px-2 py-1 text-xs text-muted-foreground"
          >
            {topic}
          </span>
        ))}
        {isCustom && (
          <button
            type="button"
            onClick={onAddTopic}
            className="flex items-center gap-1 rounded-md border border-dashed px-2 py-1 text-xs font-medium text-primary hover:bg-accent"
          >
            <Plus className="size-3" />
            Term
          </button>
        )}
        {(subcategory.topics?.length ?? 0) === 0 && !isCustom && (
          <span className="text-xs text-muted-foreground">No related terms.</span>
        )}
      </nav>
      {isCustom && (
        <div className="mt-2 flex items-center gap-2">
          <Input
            value={topicName}
            onChange={(e) => setTopicName(e.target.value)}
            placeholder="New term"
            className="h-7 text-xs"
            onKeyDown={(e) => {
              if (e.key === "Enter") onAddTopic();
            }}
          />
          <Button type="button" size="sm" onClick={onAddTopic} className="h-7 shrink-0 px-2 py-0 text-xs">
            Add
          </Button>
        </div>
      )}
    </div>
  );
}
