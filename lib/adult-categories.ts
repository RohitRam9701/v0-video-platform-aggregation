/**
 * SEPARATE ADULT MODE — CATEGORY TAXONOMY.
 *
 * Categories used to organize the adult site list in the Adult tab. Each site
 * in `lib/adult-sites.ts` can declare one or more of these category ids, and
 * the Adult tab lets you filter the list by category.
 *
 * The first group are the main site-type categories; the second group are
 * content tags (incest, family, milf) that can be applied alongside a main
 * category. "all" is a virtual filter (every site) and is not a real category.
 *
 * Note: content tagged "incest"/"family" refers to fictional step-relationship
 * role-play between consenting 18+ adult performers, not real relatives.
 */
export interface AdultCategory {
  id: string;
  label: string;
  /** Accent color used for the chip dot in the UI (hex). */
  color: string;
}

export const ADULT_CATEGORIES: AdultCategory[] = [
  // Main site-type categories.
  { id: "all", label: "All", color: "#64748b" },
  { id: "general-video", label: "General Video", color: "#ec4899" },
  { id: "studios", label: "Studios & Pro", color: "#6366f1" },
  { id: "creators", label: "Creators & Subs", color: "#8b5cf6" },
  { id: "cams", label: "Live Cams", color: "#f59e0b" },
  { id: "bdsm", label: "BDSM & Fetish", color: "#7c3aed" },
  { id: "stories", label: "Erotic Stories", color: "#06b6d4" },
  { id: "audio", label: "Erotic Audio", color: "#10b981" },
  { id: "education", label: "Sex Education", color: "#22c55e" },
  // Content tags (apply alongside a main category).
  { id: "incest", label: "Incest", color: "#ef4444" },
  { id: "family", label: "Family", color: "#f43f5e" },
  { id: "milf", label: "MILF", color: "#d946ef" },
];

/** Looks up a category by id. */
export function adultCategoryById(id: string): AdultCategory | undefined {
  return ADULT_CATEGORIES.find((category) => category.id === id);
}

/** True when the id is a known category (excluding the virtual "all"). */
export function isAdultCategory(id: string): boolean {
  return id !== "all" && adultCategoryById(id) !== undefined;
}
