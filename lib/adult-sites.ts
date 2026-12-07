/**
 * SEPARATE ADULT MODE — SITE LIST (user-managed).
 *
 * This list is intentionally EMPTY. OmniVid never ships adult/porn site entries.
 * Add your own sites here; they only appear once Adult Mode is enabled AND
 * unlocked for an eligible (non-child) profile with a valid 18+ date of birth
 * and PIN. Sites open as links on their own websites — they never appear in
 * OmniVid's feeds or search.
 *
 * Category ids (from lib/adult-categories.ts) — pick a main category and any
 * content tags:
 *   main: general-video, studios, creators, cams, bdsm, stories, audio, education
 *   tags: incest, family, milf
 *
 * Example entry:
 *   { id: "example", name: "Example Site", url: "https://example.com", searchUrl: "https://example.com/search?q={q}", categories: ["studios", "milf"] }
 *
 * Rules enforced by `validAdultSites`:
 *   - `url` must start with https://
 *   - `searchUrl` is optional, but when present must also start with https://
 *     and contain the {q} placeholder (replaced with the URL-encoded search text).
 */
export interface AdultSite {
  id: string;
  name: string;
  url: string;
  searchUrl?: string;
  /** Category ids from `ADULT_CATEGORIES` (excluding the virtual "all"). */
  categories?: string[];
}

export const ADULT_SITES: AdultSite[] = [
  // Add your own adult sites here (you add these manually), e.g.:
  // { id: "mysite", name: "My Site", url: "https://example.com", searchUrl: "https://example.com/search?q={q}", categories: ["general-video", "milf"] }
  // { id: "mystudio", name: "My Studio", url: "https://studio.example.com", categories: ["studios", "incest"] }
];

/** Returns only well-formed site entries (https URLs, valid searchUrl). */
export function validAdultSites(): AdultSite[] {
  return ADULT_SITES.filter(
    (site) =>
      /^https:\/\//i.test(site.url) &&
      (!site.searchUrl ||
        (/^https:\/\//i.test(site.searchUrl) && site.searchUrl.includes("{q}"))),
  );
}

/** Builds a site's URL for the given (optional) search query, or its base url. */
export function siteLink(site: AdultSite, query?: string): string {
  const q = query?.trim();
  if (q && site.searchUrl) {
    return site.searchUrl.replace("{q}", encodeURIComponent(q));
  }
  return site.url;
}

/**
 * Returns sites matching the given category id. The virtual "all" (or an
 * empty/undefined id) returns every site; otherwise a site matches if its
 * `categories` array includes the id.
 */
export function filterSitesByCategory(
  sites: AdultSite[],
  categoryId?: string,
): AdultSite[] {
  if (!categoryId || categoryId === "all") return sites;
  return sites.filter((site) => (site.categories ?? []).includes(categoryId));
}
