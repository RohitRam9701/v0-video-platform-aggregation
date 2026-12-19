"use client";

import { useEffect, useMemo, useState } from "react";
import { CategorySlider } from "@/components/omnvid/category-navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  ADULT_CATEGORIES,
  ADULT_CATEGORY_ALL,
  adultCategoryById,
  adultSubcategoryById,
  adultParentOfSubcategory,
} from "@/lib/adult-categories";

export function UnrestrictedCategoryNavigation({
  onQueryChange,
}: {
  onQueryChange: (query: string) => void;
}) {
  const { adultCategory, setAdultCategory } = useOmnvid();
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(null);
  const [activeRelatedTerm, setActiveRelatedTerm] = useState<string | null>(null);
  const [activeSubRelatedTerm, setActiveSubRelatedTerm] = useState<string | null>(null);

  const category = adultCategory === ADULT_CATEGORY_ALL
    ? undefined
    : adultCategoryById(adultCategory);
  const parent = adultParentOfSubcategory(adultCategory);
  const selectedSubcategory = parent
    ? adultSubcategoryById(adultCategory)
    : category?.subcategories.find((item) => item.id === activeSubcategory);
  const activeParent = parent ?? category;

  useEffect(() => {
    setActiveSubcategory(null);
    setActiveRelatedTerm(null);
    setActiveSubRelatedTerm(null);
  }, [adultCategory]);

  const selectedRelated = useMemo(
    () => selectedSubcategory?.topics.find((topic) => topic.name === activeRelatedTerm),
    [selectedSubcategory, activeRelatedTerm],
  );

  const query = useMemo(() => {
    const parts: string[] = [];
    if (activeParent) parts.push(activeParent.name);
    if (selectedSubcategory) parts.push(selectedSubcategory.name);
    if (activeRelatedTerm) parts.push(activeRelatedTerm);
    if (activeSubRelatedTerm) parts.push(activeSubRelatedTerm);
    return parts.join(" ").trim();
  }, [activeParent, selectedSubcategory, activeRelatedTerm, activeSubRelatedTerm]);

  useEffect(() => {
    onQueryChange(query);
  }, [query, onQueryChange]);

  const selectCategory = (id: string) => {
    setAdultCategory(id);
    setActiveSubcategory(null);
    setActiveRelatedTerm(null);
    setActiveSubRelatedTerm(null);
  };

  return (
    <div className="flex flex-col border-b border-border">
      <nav aria-label="Unrestricted categories" className="sticky top-0 z-20 flex gap-0.5 overflow-x-auto whitespace-nowrap border-b border-border bg-background/95 px-3 py-1.5 backdrop-blur">
        <button
          type="button"
          aria-pressed={adultCategory === ADULT_CATEGORY_ALL}
          onClick={() => selectCategory(ADULT_CATEGORY_ALL)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors",
            adultCategory === ADULT_CATEGORY_ALL
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          🌍 All
        </button>
        {ADULT_CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={adultCategory === item.id || parent?.id === item.id}
            onClick={() => selectCategory(item.id)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors",
              adultCategory === item.id || parent?.id === item.id
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <span aria-hidden="true">{item.icon}</span>
            {item.name}
          </button>
        ))}
      </nav>

      {category && (
        <CategorySlider
          label="Subcategories"
          level="subcategory"
          items={category.subcategories.map((item) => ({ id: item.id, label: item.name }))}
          activeId={activeSubcategory}
          onSelect={(id) => {
            setActiveSubcategory(id);
            setActiveRelatedTerm(null);
            setActiveSubRelatedTerm(null);
          }}
        />
      )}
      {selectedSubcategory && (
        <CategorySlider
          label="Related terms"
          level="related"
          items={selectedSubcategory.topics.map((item) => ({ id: item.name, label: item.name }))}
          activeId={activeRelatedTerm}
          onSelect={(id) => {
            setActiveRelatedTerm(id);
            setActiveSubRelatedTerm(null);
          }}
        />
      )}
      {selectedRelated?.subRelatedTerms.length ? (
        <CategorySlider
          label="Sub-related terms"
          level="subRelated"
          items={selectedRelated.subRelatedTerms.map((term) => ({ id: term, label: term }))}
          activeId={activeSubRelatedTerm}
          onSelect={setActiveSubRelatedTerm}
        />
      ) : null}
      {query && (
        <div className="flex items-center justify-between gap-2 bg-muted/20 px-3 py-1.5">
          <p className="min-w-0 truncate text-[11px] text-muted-foreground">Classification search: {query}</p>
          <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-[10px]" onClick={() => selectCategory(ADULT_CATEGORY_ALL)}>
            Clear
          </Button>
        </div>
      )}
    </div>
  );
}
