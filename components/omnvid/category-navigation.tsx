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
  const [expanded, setExpanded] = useState<string | null>(activeCategory !== "all" ? activeCategory : null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customError, setCustomError] = useState("");

  const categories = useMemo(() => getCategories(profile.id), [profile.id]);

  const selectCategory = (id: string) => {
    onSelectCategory(id);
    setExpanded((current) => (current === id ? null : id));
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
            setExpanded(null);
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
          const isExpanded = expanded === category.id;
          return (
            <button
              key={category.id}
              type="button"
              aria-expanded={isExpanded}
              onClick={() => selectCategory(category.id)}
              className={cn(
                "flex flex-shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors",
                vertical ? "w-full justify-start" : "",
                isActive || isExpanded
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

      {/* Expand panel */}
      {expanded && (
        <CategoryExpandPanel
          profile={profile}
          category={categories.find((c) => c.id === expanded)!}
          onRefresh={onRefresh}
          onClose={() => {
            setExpanded(null);
            onSelectCategory("all");
          }}
        />
      )}
    </div>
  );
}

function CategoryExpandPanel({
  profile,
  category,
  onRefresh,
  onClose,
}: {
  profile: Profile;
  category: CategorySubject;
  onRefresh?: () => void;
  onClose: () => void;
}) {
  const [activeSub, setActiveSub] = useState<string | null>(null);
  const [subName, setSubName] = useState("");
  const [topicName, setTopicName] = useState("");
  const [error, setError] = useState("");

  const isCustom = Boolean((category as { custom?: boolean }).custom);
  const subcategories = category.subcategories;

  const handleAddSub = () => {
    setError("");
    try {
      const sub = addCustomSubcategory(profile.id, category.id, subName);
      setSubName("");
      onRefresh?.();
      setActiveSub(sub.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add subcategory.");
    }
  };

  const handleAddTopic = (subId: string) => {
    setError("");
    try {
      addCustomTopic(profile.id, category.id, subId, topicName);
      setTopicName("");
      onRefresh?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add topic.");
    }
  };

  const handleRemove = () => {
    removeCustomCategory(profile.id, category.id);
    onRefresh?.();
    onClose();
  };

  return (
    <section className="mt-2 rounded-xl border border-border bg-card/40 p-3 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-bold">
          <span aria-hidden="true">{category.icon}</span>
          {category.name}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground"
          aria-label="Close category panel"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {isCustom && (
        <div className="mb-3 flex items-center justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={handleRemove}
          >
            <X className="size-3.5" />
            Remove category
          </Button>
        </div>
      )}

      {/* Subcategories */}
      <div className="mb-3">
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Subcategories
        </div>
        <div className="flex flex-wrap gap-1.5">
          {subcategories.map((sub) => {
            const isActive = activeSub === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveSub(isActive ? null : sub.id)}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors",
                  isActive
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:bg-accent",
                )}
              >
                {sub.name}
              </button>
            );
          })}
          {isCustom && (
            <button
              type="button"
              onClick={handleAddSub}
              className="flex items-center gap-1 rounded-md border border-dashed px-2.5 py-1 text-xs font-semibold text-primary hover:bg-accent"
            >
              <Plus className="size-3" />
              Add subcategory
            </button>
          )}
        </div>
      </div>

      {isCustom && subName && (
        <div className="mb-3 flex gap-2">
          <Input
            value={subName}
            onChange={(e) => setSubName(e.target.value)}
            placeholder="Subcategory name"
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAddSub();
            }}
          />
          <Button type="button" size="sm" onClick={handleAddSub} className="shrink-0">
            Add
          </Button>
        </div>
      )}

      {/* Topics */}
      {activeSub && (
        <div className="rounded-lg border-t border-border pt-3">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Related topics · {subcategories.find((s) => s.id === activeSub)?.name}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(subcategories.find((s) => s.id === activeSub)?.topics ?? []).map((topic) => (
              <span
                key={topic}
                className="rounded-md border border-border bg-background px-2 py-0.5 text-xs text-muted-foreground"
              >
                {topic}
              </span>
            ))}
            {isCustom && (
              <button
                type="button"
                onClick={() => handleAddTopic(activeSub)}
                className="flex items-center gap-1 rounded-md border border-dashed px-2 py-0.5 text-xs font-semibold text-primary hover:bg-accent"
              >
                <Plus className="size-3" />
                Add topic
              </button>
            )}
          </div>
          {isCustom && (
            <div className="mt-2 flex gap-2">
              <Input
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                placeholder="Topic name"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddTopic(activeSub);
                }}
              />
              <Button
                type="button"
                size="sm"
                onClick={() => handleAddTopic(activeSub)}
                className="shrink-0"
              >
                Add
              </Button>
            </div>
          )}
        </div>
      )}

      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      {subcategories.length === 0 && !isCustom && (
        <p className="text-xs text-muted-foreground">
          No subcategories defined yet for this category.
        </p>
      )}
    </section>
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
