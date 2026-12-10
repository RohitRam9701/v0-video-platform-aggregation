/**
 * SEPARATE ADULT MODE — CATEGORY TAXONOMY (hierarchical).
 *
 * Mirrors the normal mode's category structure: a rail of top-level subject
 * categories, each expanding into subcategories, and each subcategory listing
 * related topics — the browse-by-subject navigation for Adult Mode.
 *
 * Each site in `lib/adult-sites.ts` declares one or more **subcategory ids**
 * (the leaf level). A site belongs to a top-level category through its
 * subcategory. The virtual "all" filter shows every site and is not a real
 * category.
 *
 * Taxonomy is derived from standard adult-content categorisation schemes
 * (site-type groupings: free tubes, premium studios, creator platforms, live
 * cams, fetish, erotic media, content themes, sex education) plus content-genre
 * themes drawn from common adult-video genre taxonomies.
 *
 * Note: content tagged "incest"/"family" refers to fictional step-relationship
 * role-play between consenting 18+ adult performers, not real relatives.
 */

export interface AdultCategoryTopic {
  name: string;
}

export interface AdultCategorySubcategory {
  id: string;
  name: string;
  /** Related terms / topics under this subcategory. */
  topics: string[];
}

export interface AdultCategorySubject {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  subcategories: AdultCategorySubcategory[];
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function build(
  name: string,
  icon: string,
  color: string,
  description: string,
  rows: Array<[string, string[]]>,
): AdultCategorySubject {
  return {
    id: slug(name),
    name,
    icon,
    color,
    description,
    subcategories: rows.map(([subName, topics]) => ({
      id: slug(`${slug(name)}-${subName}`),
      name: subName,
      topics,
    })),
  };
}

/**
 * The top-level Adult Mode categories. "all" is a virtual filter (every site)
 * and is handled separately — it is not part of this array.
 */
export const ADULT_CATEGORIES: AdultCategorySubject[] = [
  build(
    "Video Platforms",
    "🎬",
    "#ec4899",
    "Free tube sites, premium studios and the in-app Spectrum platform.",
    [
      [
        "Free Tube Sites",
        ["Amateur", "Gonzo", "Hardcore", "Softcore", "Reality", "Point-of-View", "Verified Creators", "Trending"],
      ],
      [
        "Premium Studios",
        ["Feature Films", "Series", "High Production", "Exclusive Content", "Subscriptions", "Interracial"],
      ],
      ["In-App Platform", ["Spectrum", "Own Uploads", "Private Collection"]],
    ],
  ),
  build(
    "Creator Platforms",
    "🎥",
    "#8b5cf6",
    "Subscription and creator-driven platforms where performers sell content directly.",
    [
      [
        "Subscription Platforms",
        ["Pay-per-Content", "Custom Content", "Direct Messaging", "Tip-based", "Exclusive Feeds"],
      ],
      ["Clip Markets", ["Fetish Clips", "Custom Requests", "Selling Content", "Clip Sales"]],
    ],
  ),
  build(
    "Live Cams",
    "🟡",
    "#f59e0b",
    "Live webcam and interactive adult streaming platforms.",
    [
      [
        "Live Video Cams",
        ["Interactive Shows", "Tip-based Shows", "Private Shows", "Group Shows", "Cam Performers"],
      ],
      ["Phone & Chat", ["Phone Sex", "Text Chat", "Direct Calls", "Paid Chat"]],
    ],
  ),
  build(
    "Fetish & BDSM",
    "🟣",
    "#7c3aed",
    "BDSM, domination and niche fetish content.",
    [
      [
        "BDSM & Domination",
        ["Bondage", "Domination", "Submission", "Pain Play", "Rope Play", "Discipline", "Dominant Women"],
      ],
      [
        "Fetish Sites",
        ["Foot Fetish", "Fetish Gear", "Tickling", "Wet & Messy", "Body Fetish", "Roleplay"],
      ],
    ],
  ),
  build(
    "Erotic Media",
    "📚",
    "#06b6d4",
    "Erotic literature and audio content.",
    [
      [
        "Erotic Stories",
        ["Erotica", "Fanfiction", "Memoir", "Audio Erotica", "Literary Works", "Romance"],
      ],
      [
        "Erotic Audio",
        ["ASMR", "Audio Erotica", "Soundgasm", "Voice Roleplay", "Audio Stories", "Hypnosis"],
      ],
    ],
  ),
  build(
    "Content Themes",
    "🏷️",
    "#f43f5e",
    "Genre and content-tag themes that can apply across site types.",
    [
      [
        "Performer & Orientation",
        ["Amateur", "MILF", "LGBTQ+", "Interracial", "BBW", "Transgender", "Lesbian", "Gay", "Mature", "Verified"],
      ],
      [
        "Narrative & Roleplay",
        ["Fauxcest", "Step-family", "Romance", "Erotic Hypnosis", "Roleplay", "Taboo", "Hypnosis"],
      ],
      ["Anime & Animation", ["Hentai", "Anime", "Furry", "Cartoon", "3D Animation", "Illustration"]],
    ],
  ),
  build(
    "Sex Education & Health",
    "⚕️",
    "#22c55e",
    "Informative sex education and sexual wellness resources.",
    [
      [
        "Sex Education",
        ["Reproduction", "Contraception", "Sexual Health", "Consent", "Anatomy", "STI Awareness", "Relationships"],
      ],
      [
        "Sexual Wellness",
        ["Pleasure", "Wellness", "Communication", "Boundaries", "Self-Care", "Intimacy"],
      ],
    ],
  ),
];

/** The virtual "all" filter id — every site, not a real category. */
export const ADULT_CATEGORY_ALL = "all";

/** Looks up a top-level category by id. */
export function adultCategoryById(id: string): AdultCategorySubject | undefined {
  return ADULT_CATEGORIES.find((category) => category.id === id);
}

/** True when the id is a known top-level category. */
export function isAdultCategory(id: string): boolean {
  return id !== ADULT_CATEGORY_ALL && adultCategoryById(id) !== undefined;
}

/** Looks up a subcategory by id across every top-level category. */
export function adultSubcategoryById(id: string): AdultCategorySubcategory | undefined {
  for (const category of ADULT_CATEGORIES) {
    const sub = category.subcategories.find((s) => s.id === id);
    if (sub) return sub;
  }
  return undefined;
}

/** Subcategories of a top-level category (empty for "all" / unknown). */
export function adultSubcategoriesOf(parentId: string): AdultCategorySubcategory[] {
  return adultCategoryById(parentId)?.subcategories ?? [];
}

/** The top-level category that owns a given subcategory id. */
export function adultParentOfSubcategory(subId: string): AdultCategorySubject | undefined {
  return ADULT_CATEGORIES.find((c) => c.subcategories.some((s) => s.id === subId));
}

/** True when the id is a known subcategory. */
export function isAdultSubcategory(id: string): boolean {
  return id !== ADULT_CATEGORY_ALL && adultSubcategoryById(id) !== undefined;
}
