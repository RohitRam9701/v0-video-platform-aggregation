"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { CategorySlider } from "@/components/omnvid/category-navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  ADULT_CATEGORIES,
  ADULT_CATEGORY_ALL,
  type AdultCategorySubject,
} from "@/lib/adult-categories";

export function UnrestrictedCategoryNavigation({
  onQueryChange,
}: {
  onQueryChange: (query: string) => void;
}) {
  const { adultCategory, setAdultCategory, activeProfile } = useOmnvid();
  const storageKey = `omnvid.unrestricted.custom-categories.v1.${activeProfile.id}`;
  const [customCategories, setCustomCategories] = useState<AdultCategorySubject[]>([]);
  const [customLoaded, setCustomLoaded] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customTerms, setCustomTerms] = useState("");
  const [customError, setCustomError] = useState("");
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(null);
  const [activeRelatedTerm, setActiveRelatedTerm] = useState<string | null>(null);
  const [activeSubRelatedTerm, setActiveSubRelatedTerm] = useState<string | null>(null);
  const categories = useMemo(() => [...ADULT_CATEGORIES, ...customCategories], [customCategories]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setCustomCategories(Array.isArray(parsed) ? parsed : []);
    } catch {
      setCustomCategories([]);
    }
    setCustomLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (customLoaded) window.localStorage.setItem(storageKey, JSON.stringify(customCategories));
  }, [customCategories, customLoaded, storageKey]);

  const category = adultCategory === ADULT_CATEGORY_ALL
    ? undefined
    : categories.find((item) => item.id === adultCategory);
  const parent = categories.find((item) => item.subcategories.some((sub) => sub.id === adultCategory));
  const selectedSubcategory = parent
    ? parent.subcategories.find((sub) => sub.id === adultCategory)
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
              ? "border-emerald-600 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
              : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          🌍 All
        </button>
        {categories.map((item) => (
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
        <button type="button" onClick={() => setBuilderOpen((open) => !open)} className="flex shrink-0 items-center gap-1 rounded-lg border border-dashed border-primary/40 px-3 py-1 text-xs font-semibold text-primary hover:bg-accent">
          <Plus className="size-3.5" /> Custom
        </button>
      </nav>

      {builderOpen && (
        <div className="flex flex-wrap items-end gap-2 border-b border-border bg-card/40 px-3 py-2">
          <label className="flex min-w-40 flex-1 flex-col gap-1 text-[10px] font-semibold text-muted-foreground">Category name
            <Input value={customName} onChange={(event) => setCustomName(event.target.value)} placeholder="e.g. Unusual technology" className="h-8 text-xs" maxLength={48} />
          </label>
          <label className="flex min-w-52 flex-[2] flex-col gap-1 text-[10px] font-semibold text-muted-foreground">Related terms (comma-separated)
            <Input value={customTerms} onChange={(event) => setCustomTerms(event.target.value)} placeholder="e.g. prototypes, failures, experiments" className="h-8 text-xs" maxLength={300} />
          </label>
          <Button type="button" size="sm" className="h-8" onClick={() => {
            const name = customName.trim();
            const terms = [...new Set(customTerms.split(",").map((term) => term.trim()).filter(Boolean))];
            if (!name) { setCustomError("Enter a category name."); return; }
            if (categories.some((item) => item.name.toLowerCase() === name.toLowerCase())) { setCustomError("That category already exists."); return; }
            const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
            const id = `custom-${slug(name)}-${Date.now().toString(36)}`;
            const created: AdultCategorySubject = { id, name, icon: "✦", color: "#64748b", description: "Custom Unrestricted classification.", subcategories: terms.length ? [{ id: `${id}-related-terms`, name: "Related terms", topics: terms.map((term) => ({ name: term, subRelatedTerms: [] })) }] : [] };
            setCustomCategories((current) => [...current, created]);
            setAdultCategory(id);
            setCustomName(""); setCustomTerms(""); setCustomError(""); setBuilderOpen(false);
          }}><Plus className="size-3.5" /> Add</Button>
          <Button type="button" size="sm" variant="ghost" className="h-8" onClick={() => setBuilderOpen(false)} aria-label="Close custom category builder"><X className="size-3.5" /></Button>
          {customError && <p className="w-full text-[11px] text-destructive">{customError}</p>}
        </div>
      )}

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
