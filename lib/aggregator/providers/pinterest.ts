import type { CountryConfig } from "@/lib/countries";
import { buildUrl, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { requireEnv, type Provider } from "./base";

interface PinterestPin {
  id: string;
  title?: string;
  description?: string;
  alt_text?: string;
  link?: string;
  created_at?: string;
  media?: {
    media_type?: string;
    images?: Record<string, { url?: string } | undefined>;
  };
  board_owner?: { username?: string };
}
interface PinterestPinsResponse { items?: PinterestPin[]; bookmark?: string | null; }

function toMediaItem(pin: PinterestPin): MediaItem | null {
  if (pin.media?.media_type?.toLowerCase() !== "video") return null;
  const pinUrl = `https://www.pinterest.com/pin/${encodeURIComponent(pin.id)}/`;
  const thumbnail = pin.media.images?.["600x"]?.url ?? pin.media.images?.["400x300"]?.url;
  return {
    id: `pinterest:${pin.id}`,
    platformId: "pinterest-video",
    title: pin.title?.trim() || pin.description?.split("\n")[0]?.slice(0, 140) || "Pinterest video Pin",
    creator: pin.board_owner?.username ? `@${pin.board_owner.username}` : "Connected Pinterest account",
    url: pinUrl,
    embedUrl: `https://assets.pinterest.com/ext/embed.html?id=${encodeURIComponent(pin.id)}`,
    thumbnail,
    description: pin.description ?? pin.alt_text,
    publishedAt: pin.created_at,
    isLive: false,
    kind: "short",
  };
}

async function fetchVideoPins(): Promise<MediaItem[]> {
  const token = requireEnv("PINTEREST_ACCESS_TOKEN");
  const url = buildUrl("https://api.pinterest.com/v5/pins", {
    page_size: "100",
    pin_filter: "exclude_repins",
  });
  const response = await requestJson<PinterestPinsResponse>(url, {
    headers: { Authorization: "Bearer " + token },
    revalidate: 300,
  });
  return (response.items ?? []).map(toMediaItem).filter((item): item is MediaItem => Boolean(item));
}

async function feed(filter: FeedFilter, _country: CountryConfig): Promise<MediaItem[]> {
  return filter === "shorts" ? fetchVideoPins() : [];
}
async function search(query: string, _country: CountryConfig): Promise<MediaItem[]> {
  const needle = query.trim().toLowerCase();
  return (await fetchVideoPins()).filter((item) =>
    `${item.title} ${item.creator} ${item.description ?? ""}`.toLowerCase().includes(needle),
  );
}

export const pinterestProvider: Provider = {
  id: "pinterest-video",
  name: "Pinterest Video",
  requiredEnv: ["PINTEREST_ACCESS_TOKEN"],
  feeds: ["shorts"],
  countries: "all",
  countryIndependent: true,
  fetchFeed: feed,
  fetchSearch: search,
};
