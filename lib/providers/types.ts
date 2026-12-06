import type { Region } from "./regions";

export type FeedKind = "trending" | "latest" | "popular" | "shorts" | "live";

export interface Video {
  id: string;
  title: string;
  channel: string;
  /** Matches an id in lib/platforms.ts */
  platformId: string;
  views: string;
  duration: string;
  likes: string;
  timeAgo: string;
  thumbnail?: string;
  /** Page to watch the video on its original platform */
  videoUrl?: string;
  /** Official embeddable player URL. `{host}` is replaced by the page hostname (Twitch). */
  embedUrl?: string;
  /** Raw numbers used for sorting (not displayed) */
  viewCount?: number;
  /** Unix seconds */
  publishedAt?: number;
  isLive?: boolean;
  /** Portrait video (Shorts) */
  vertical?: boolean;
}

export interface ProviderContext {
  region: Region;
  signal?: AbortSignal;
}

export interface Provider {
  /** Matches a platform id in lib/platforms.ts */
  id: string;
  name: string;
  /** Environment variables required (empty = works without a key) */
  env: string[];
  docs: string;
  kinds: FeedKind[];
  canSearch: boolean;
  /** true = content follows the selected region. false = global catalogue, capped in feeds. */
  regional: boolean;
  /** If set, only contributes to feeds for these region codes (search is unaffected). */
  feedRegions?: string[];
  /** Max items contributed to a mixed feed when not regional (default 6) */
  cap?: number;
  feed?(kind: FeedKind, ctx: ProviderContext): Promise<Video[]>;
  search?(query: string, ctx: ProviderContext): Promise<Video[]>;
}

export interface ProviderStatus {
  id: string;
  ok: boolean;
  count: number;
  error?: string;
}
