import type { CountryConfig } from "@/lib/countries";
import { buildUrl, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor } from "../utils";
import { requireEnv, type Provider } from "./base";

const API_BASE = "https://graph.instagram.com/v27.0";

interface InstagramMedia {
  id: string;
  caption?: string;
  media_type?: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  media_product_type?: "FEED" | "REELS" | "STORY";
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  username?: string;
}
interface InstagramMediaResponse { data?: InstagramMedia[]; paging?: { next?: string }; }

function toMediaItem(media: InstagramMedia): MediaItem | null {
  if (media.media_type !== "VIDEO") return null;
  const permalink = media.permalink ?? "";
  const pathMatch = permalink.match(/instagram\.com\/(reel|p|tv)\/([^/?#]+)/i);
  const embedUrl = pathMatch ? `https://www.instagram.com/${pathMatch[1]}/${pathMatch[2]}/embed` : undefined;
  const isReel = media.media_product_type === "REELS" || /\/reel\//i.test(permalink);
  return {
    id: `instagram:${media.id}`,
    platformId: "instagram-reels",
    title: media.caption?.split("\n")[0]?.slice(0, 140) || (isReel ? "Instagram Reel" : "Instagram video"),
    creator: media.username ? `@${media.username}` : "Connected Instagram account",
    url: permalink || `https://www.instagram.com/`,
    embedUrl,
    thumbnail: media.thumbnail_url ?? media.media_url,
    description: media.caption,
    publishedAt: media.timestamp,
    isLive: false,
    kind: isReel ? "short" : kindFor(undefined),
  };
}

async function fetchVideos(): Promise<MediaItem[]> {
  const userId = requireEnv("INSTAGRAM_USER_ID");
  const token = requireEnv("INSTAGRAM_ACCESS_TOKEN");
  const url = buildUrl(`${API_BASE}/${encodeURIComponent(userId)}/media`, {
    fields: "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,username",
    limit: "50",
    access_token: token,
  });
  const response = await requestJson<InstagramMediaResponse>(url, { revalidate: 300 });
  return (response.data ?? []).map(toMediaItem).filter((item): item is MediaItem => Boolean(item));
}

async function feed(_filter: FeedFilter, _country: CountryConfig): Promise<MediaItem[]> {
  return fetchVideos();
}
async function search(query: string, _country: CountryConfig): Promise<MediaItem[]> {
  const needle = query.trim().toLowerCase();
  return (await fetchVideos()).filter((item) =>
    `${item.title} ${item.creator} ${item.description ?? ""}`.toLowerCase().includes(needle),
  );
}

export const instagramProvider: Provider = {
  id: "instagram-reels",
  name: "Instagram Videos & Reels",
  requiredEnv: ["INSTAGRAM_USER_ID", "INSTAGRAM_ACCESS_TOKEN"],
  feeds: ["trending", "latest", "popular", "shorts"],
  countries: "all",
  fetchFeed: feed,
  fetchSearch: search,
};
