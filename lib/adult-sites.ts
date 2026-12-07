/**
 * ADULT MODE SITE LIST — add your own sites here.
 *
 * This list is intentionally empty. Nothing here is ever sent to a profile unless
 * Adult Mode is enabled AND unlocked (adult profile, 18+ date of birth, PIN) — enforced
 * on the server in /api/adult. Sites open as links on their own websites.
 *
 * Example entry (replace with real values):
 *   { id: "example", name: "Example Site", url: "https://example.com", searchUrl: "https://example.com/search?q={q}" }
 *
 * `searchUrl` is optional; `{q}` is replaced with the URL-encoded search text.
 * Only https:// URLs are accepted.
 */
export interface AdultSite {
  id: string
  name: string
  url: string
  searchUrl?: string
}

export const ADULT_SITES: AdultSite[] = [
  // add entries here
]

export const validAdultSites = (): AdultSite[] =>
  ADULT_SITES.filter((s) => /^https:\/\//i.test(s.url) && (!s.searchUrl || (/^https:\/\//i.test(s.searchUrl) && s.searchUrl.includes("{q}"))))
