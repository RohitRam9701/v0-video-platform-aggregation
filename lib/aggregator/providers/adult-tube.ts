import type { AdultSite } from "@/lib/adult-sites";
import { requestText } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import type { Provider } from "./base";

const PER_PAGE = 30;

const HTML_ESCAPE = /[.*+?^${}()|[\]\\]/g;

/**
 * Builds a regex that matches the site's watch-page URL (with the video id
 * captured). The `watchUrl` template defines the shape: `{id}` is replaced by
 * a capture group, the rest is escaped. The optional scheme/host prefix lets it
 * match both absolute and relative hrefs in the scraped HTML.
 */
export function buildIdRegex(watchUrl: string): RegExp {
  const [before, after = ""] = watchUrl.split("{id}");
  const path = before.replace(/^https?:\/\/[^/]+/i, "");
  const escapedPath = path.replace(HTML_ESCAPE, "\\$&");
  const escapedAfter = after.replace(HTML_ESCAPE, "\\$&");
  const pattern = `(?:https?:\\/\\/[^/\\s"'<>]+)?${escapedPath}([\\w-]+)${escapedAfter}`;
  return new RegExp(pattern, "gi");
}

const TITLE_ATTR = /title="([^"]{1,200})"/i;
const IMG_SRC = /(?:data-src|src)="(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp))"/i;

/** Heuristically pulls a title + thumbnail from the HTML window around a match. */
function extractMeta(html: string, index: number): { title?: string; thumbnail?: string } {
  const windowStart = Math.max(0, index - 400);
  const window = html.slice(windowStart, index + 400);
  const title = TITLE_ATTR.exec(window)?.[1]?.trim() || undefined;
  const thumbnail = IMG_SRC.exec(window)?.[1] || undefined;
  return { title, thumbnail };
}

/** Scrapes an HTML results page and turns every video link into a MediaItem. */
export function scrapeHtml(html: string, site: AdultSite, limit = PER_PAGE): MediaItem[] {
  if (!site.watchUrl) return [];
  const idRegex = buildIdRegex(site.watchUrl);
  const seen = new Set<string>();
  const items: MediaItem[] = [];
  let match: RegExpExecArray | null;
  idRegex.lastIndex = 0;
  while ((match = idRegex.exec(html)) !== null) {
    const videoId = match[1];
    if (!videoId || seen.has(videoId)) continue;
    seen.add(videoId);
    const { title, thumbnail } = extractMeta(html, match.index);
    const isLive = site.kind === "live";
    items.push({
      id: `${site.id}:${videoId}`,
      platformId: site.id,
      title: title ?? `${site.name} video`,
      creator: site.name,
      url: site.watchUrl!.replace("{id}", videoId),
      embedUrl: site.embedUrl?.replace("{id}", videoId),
      thumbnail,
      isLive,
      kind: isLive ? "live" : "long",
    });
    if (items.length >= limit) break;
  }
  return items;
}

/**
 * Builds a Provider for one adult video site. It scrapes the search/feed HTML
 * (the site exposes no public JSON API to third-party apps) and produces
 * embeddable MediaItems so the videos play in OmniVid's built-in player when
 * the site allows cross-origin embedding, otherwise they open the watch page.
 */
export function adultTubeProvider(site: AdultSite): Provider {
  const searchUrl = (query: string): string =>
    site.searchUrl!.replace("{q}", encodeURIComponent(query));

  const scrape = async (pageUrl: string, limit: number): Promise<MediaItem[]> => {
    const html = await requestText(pageUrl, { revalidate: 600 });
    return scrapeHtml(html, site, limit);
  };

  return {
    id: site.id,
    name: site.name,
    requiredEnv: [],
    feeds: ["trending", "latest", "popular"] as FeedFilter[],
    countries: "all",
    countryAware: true,
    fetchFeed: async (filter: FeedFilter) => {
      // No sort API for scraped sites: the homepage's featured listing serves
      // as trending/popular; latest is also the homepage order.
      void filter;
      return scrape(site.url, PER_PAGE);
    },
    fetchSearch: async (query: string) => scrape(searchUrl(query), PER_PAGE),
  };
}
