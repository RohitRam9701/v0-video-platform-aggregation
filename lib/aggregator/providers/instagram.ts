import type { CountryConfig } from "@/lib/countries";
import { buildUrl, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor } from "../utils";
import type { Provider } from "./base";

/**
 * Instagram provider.
 *
 * Instagram exposes no public API for third-party video discovery, so this
 * provider reads Instagram's public web reels/explore endpoints (the same
 * endpoints the Instagram web app uses). It is unofficial and may change
 * without notice; it is keyless and fails gracefully — when the endpoint is
 * unavailable the aggregator reports Instagram as a source gap instead of
 * breaking the feed.
 *
 * Videos are treated as short-form reels (vertical, short duration).
 */

const EXPLORE_URL = "https://www.instagram.com/explore/grid";

interface InstagramMedia {
  id?: string;
  code?: string;
  caption?: { text?: string };
  media_type?: number; // 2 = video / reel
  image_versions2?: { candidates?: { width?: number; height?: number; url?: string }[] };
  video_versions?: { height?: number; width?: number; url?: string }[];
  duration?: number;
  like_count?: number;
  view_count?: number;
  comment_count?: number;
  taken_at?: number;
  user?: { username?: string; full_name?: string };
}

interface InstagramExploreResponse {
  items?: InstagramMedia[];
}

const PUBLIC_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/** Builds Instagram's official embed iframe URL for a reel. */
export function instagramEmbedUrl(mediaId: string): string {
  return `https://www.instagram.com/reel/${mediaId}/embed`;
}

function toMediaItem(media: InstagramMedia): MediaItem | null {
  const id = media.id ?? media.code;
  if (!id) return null;
  // Keep only video/reel media (media_type 2 = video). When the field is
  // absent we still include it — the explore grid is predominantly reels.
  if (media.media_type != null && media.media_type !== 2) return null;
  const username = media.user?.username ?? "instagram";
  const durationSeconds = media.duration;
  const candidates = media.image_versions2?.candidates ?? [];
  // Prefer the tallest (most vertical) candidate as the thumbnail.
  const thumbnail =
    candidates.slice().sort((a, b) => (b.height ?? 0) - (a.height ?? 0))[0]
      ?.url ?? candidates[0]?.url ?? media.video_versions?.[0]?.url;
  return {
    id: `instagram:${id}`,
    platformId: "instagram-reels",
    title: media.caption?.text || `Reel by @${username}`,
    creator: `@${username}`,
    url: `https://www.instagram.com/reel/${id}`,
    // Instagram's official embed iframe for a reel — plays in-app.
    embedUrl: instagramEmbedUrl(id),
    thumbnail,
    description: media.caption?.text,
    durationSeconds,
    views: media.view_count,
    likes: media.like_count,
    publishedAt: media.taken_at
      ? new Date(media.taken_at * 1000).toISOString()
      : undefined,
    isLive: false,
    kind: kindFor(durationSeconds),
  };
}

async function explore(country: CountryConfig): Promise<MediaItem[]> {
  const data = await requestJson<InstagramExploreResponse>(
    buildUrl(EXPLORE_URL, {
      // Best-effort region hint; Instagram decides the actual region server-side.
      country: country.code === "WORLD" ? "US" : country.code,
    }),
    {
      headers: { "User-Agent": PUBLIC_USER_AGENT },
      revalidate: 900,
    },
  );
  return (data.items ?? []).flatMap((media) => {
    const item = toMediaItem(media);
    return item ? [item] : [];
  });
}

async function feed(filter: FeedFilter, country: CountryConfig): Promise<MediaItem[]> {
  const items = await explore(country);
  if (filter === "shorts" || filter === "trending") return items;
  return items;
}

async function search(query: string, country: CountryConfig): Promise<MediaItem[]> {
  // Instagram's web search requires signed/obfuscated requests that are not
  // keyless, so keyword search falls back to the explore feed filtered by the
  // query in the caption/creator. This keeps search functional without keys.
  const items = await explore(country);
  const needle = query.toLowerCase();
  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(needle) ||
      item.creator.toLowerCase().includes(needle),
  );
}

export const instagramProvider: Provider = {
  id: "instagram-reels",
  name: "Instagram Reels",
  requiredEnv: [],
  feeds: ["trending", "shorts"],
  countries: "all",
  fetchFeed: feed,
  fetchSearch: search,
};
