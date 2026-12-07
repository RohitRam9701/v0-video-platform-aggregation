import { buildIdRegex, type AdultSite } from "@/lib/adult-sites";
import { requestText } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import type { Provider } from "./base";

const PER_PAGE = 30;

const TITLE_ATTR = /title="([^"]{1,200})"/i;
const IMG_SRC = /(?:data-src|src)="(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp))"/i;
/** A bare runtime like 12:34 or 1:02:03. */
const DURATION_RE = /\b(\d{1,3}:\d{2}(?::\d{2})?)\b/;
/** A view/watch count such as "1.2M views", "12K watches", "1,234 watching". */
const VIEWS_RE = /([\d.,]+)\s*([KkMm]?)\s*(?:views|watches|watching|viewers)\b/i;
/** An absolute date like 2024-01-15 or 2024/1/5. */
const DATE_ISO_RE = /\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/;
/** A relative date like "2 days ago" or "1 week ago". */
const DATE_RELATIVE_RE = /\b(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago\b/i;
const RELATIVE_UNITS_MS: Record<string, number> = {
  second: 1_000,
  minute: 60_000,
  hour: 3_600_000,
  day: 86_400_000,
  week: 604_800_000,
  month: 2_592_000_000,
  year: 31_536_000_000,
};

/** Parses compact counts like "1.2M", "12K", "1,234" into a number. */
function parseCount(text: string): number | undefined {
  const match = /([\d.,]+)\s*([KkMm]?)/.exec(text.trim());
  if (!match) return undefined;
  const value = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(value)) return undefined;
  const multiplier = match[2] ? match[2].toLowerCase() : "";
  if (multiplier === "k") return Math.round(value * 1_000);
  if (multiplier === "m") return Math.round(value * 1_000_000);
  return Math.round(value);
}

/** Parses a "12:34" / "1:02:03" runtime into seconds. */
function parseRuntime(text: string): number | undefined {
  const parts = text.split(":").map(Number);
  if (parts.some((part) => Number.isNaN(part))) return undefined;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

/** Parses an upload date from an absolute date or a relative "X ago" phrase. */
function parsePublished(text: string): string | undefined {
  const iso = DATE_ISO_RE.exec(text);
  if (iso) {
    const [, year, month, day] = iso;
    const date = new Date(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T00:00:00Z`);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  const relative = DATE_RELATIVE_RE.exec(text);
  if (relative) {
    const [, count, unit] = relative;
    const ms = Number(count) * (RELATIVE_UNITS_MS[unit.toLowerCase()] ?? 0);
    if (ms > 0) return new Date(Date.now() - ms).toISOString();
  }
  return undefined;
}

/**
 * Best-effort metadata extraction from the HTML window around a video link.
 * Scraped tube sites expose duration and view counts in their listing cards, so
 * these are pulled where present to make the card/search metadata complete.
 */
function extractMeta(
  html: string,
  index: number,
): { title?: string; thumbnail?: string; durationSeconds?: number; views?: number; publishedAt?: string } {
  const windowStart = Math.max(0, index - 600);
  const window = html.slice(windowStart, index + 600);
  const title = TITLE_ATTR.exec(window)?.[1]?.trim() || undefined;
  const thumbnail = IMG_SRC.exec(window)?.[1] || undefined;
  const durationSeconds = parseRuntime(DURATION_RE.exec(window)?.[1] ?? "");
  const views = parseCount(VIEWS_RE.exec(window)?.[0] ?? "");
  const publishedAt = parsePublished(window);
  return { title, thumbnail, durationSeconds, views, publishedAt };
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
    const { title, thumbnail, durationSeconds, views, publishedAt } = extractMeta(html, match.index);
    const isLive = site.kind === "live";
    items.push({
      id: `${site.id}:${videoId}`,
      platformId: site.id,
      title: title ?? `${site.name} video`,
      creator: site.name,
      url: site.watchUrl!.replace("{id}", videoId),
      embedUrl: site.embedUrl?.replace("{id}", videoId),
      thumbnail,
      description: title ? `${title} — from ${site.name}` : undefined,
      tags: site.categories && site.categories.length > 0 ? [...site.categories] : undefined,
      durationSeconds,
      views,
      publishedAt,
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
