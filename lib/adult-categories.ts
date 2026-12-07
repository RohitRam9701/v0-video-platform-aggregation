/**
 * SEPARATE ADULT MODE — CATEGORY TAXONOMY.
 *
 * Categories used to organize the adult site list in the Adult tab. Each site
 * in `lib/adult-sites.ts` can declare one or more of these category ids, and
 * the Adult tab lets you filter the list by category.
 *
 * "all" is a virtual filter (every site) and is not a real site category.
 */
export interface AdultCategory {
  id: string;
  label: string;
  /** Accent color used for the chip dot in the UI (hex). */
  color: string;
}

export const ADULT_CATEGORIES: AdultCategory[] = [
  { id: "all", label: "All", color: "#64748b" },
  { id: "hardcore", label: "Hard Core", color: "#ec4899" },
  { id: "incest-family", label: "Incest & Family", color: "#ef4444" },
  { id: "amateur", label: "Amateur", color: "#f59e0b" },
  { id: "hentai", label: "Animated / Hentai", color: "#8b5cf6" },
  { id: "bdsm", label: "BDSM", color: "#6366f1" },
  { id: "lesbian", label: "Lesbian", color: "#db2777" },
  { id: "gay", label: "Gay / Male", color: "#3b82f6" },
  { id: "milf", label: "MILF", color: "#10b981" },
  { id: "teen", label: "Teen (18+)", color: "#06b6d4" },
  { id: "pornstar", label: "Pornstar / Verified", color: "#22c55e" },
  { id: "general", label: "General / Mixed", color: "#64748b" },
];

/** Looks up a category by id. */
export function adultCategoryById(id: string): AdultCategory | undefined {
  return ADULT_CATEGORIES.find((category) => category.id === id);
}

/** True when the id is a known category (excluding the virtual "all"). */
export function isAdultCategory(id: string): boolean {
  return id !== "all" && adultCategoryById(id) !== undefined;
}
