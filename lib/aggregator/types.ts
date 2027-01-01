import type { CountryCode } from "@/lib/countries";

export const FEED_FILTERS = ["trending", "latest", "popular", "shorts", "live"] as const;
export type FeedFilter = (typeof FEED_FILTERS)[number];

export function isFeedFilter(value: string): value is FeedFilter {
  return (FEED_FILTERS as readonly string[]).includes(value);
}

export type MediaKind = "long" | "short" | "live";

export interface MediaItem {
  /** Globally unique: `${platformId}:${sourceId}`. */
  id: string;
  platformId: string;
  title: string;
  creator: string;
  /** Watch page on the source platform. */
  url: string;
  thumbnail?: string;
  /** Iframe-ready player URL when the platform allows embedding. */
  embedUrl?: string;
  /** MIME type for publicly exposed direct media with extensionless URLs. */
  directMime?: string;
  /** Twitch player needs the embedding hostname, so it is resolved on the client. */
  twitchChannel?: string;
  /** Short synopsis/summary of the video. Populated by providers that expose it. */
  description?: string;
  /** Keywords/tags describing the video. Used for richer search matching. */
  tags?: string[];
  durationSeconds?: number;
  views?: number;
  likes?: number;
  /** Local OmniVid aggregate rating, when the source exposes it. */
  ratingAverage?: number;
  ratingCount?: number;
  viewers?: number;
  publishedAt?: string;
  isLive: boolean;
  kind: MediaKind;
  /** Whether the video is free or paid. Scraped/public platform videos are
   *  free by default; the user can mark their own uploads as paid. */
  pricing?: "free" | "paid";
  /** Platform-specific note shown on the video card when the content can't be
   *  embedded inline (e.g. a platform that blocks third-party embedding). */
  note?: string;
}

export type SourceState = "ok" | "empty" | "no-key" | "unsupported" | "error";

export interface SourceStatus {
  platformId: string;
  name: string;
  state: SourceState;
  count: number;
  message?: string;
}

export interface FeedResponse {
  items: MediaItem[];
  sources: SourceStatus[];
  country: CountryCode;
  filter: FeedFilter | "search";
  query?: string;
  fetchedAt: string;
}

export interface ProviderStatus {
  id: string;
  name: string;
  requiredEnv: string[];
  optionalEnv: string[];
  configured: boolean;
  feeds: FeedFilter[];
  search: boolean;
  countries: CountryCode[] | "all";
}
