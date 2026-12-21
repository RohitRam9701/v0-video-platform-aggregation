import type { CountryConfig } from "@/lib/countries";
import { buildUrl, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { requireEnv, type Provider } from "./base";

const API_BASE = "https://graph.facebook.com/v27.0";

interface FacebookAttachment {
  media_type?: string;
  media?: { image?: { src?: string } };
  target?: { id?: string; url?: string };
  url?: string;
  subattachments?: { data?: FacebookAttachment[] };
}
interface FacebookPost {
  id: string;
  message?: string;
  created_time?: string;
  permalink_url?: string;
  attachments?: { data?: FacebookAttachment[] };
}
interface FacebookFeedResponse { data?: FacebookPost[]; paging?: { next?: string }; }

function collectVideoAttachments(attachments: FacebookAttachment[] = []): FacebookAttachment[] {
  return attachments.flatMap((attachment) => [
    ...(attachment.media_type === "video" || attachment.media_type === "reel" ? [attachment] : []),
    ...collectVideoAttachments(attachment.subattachments?.data ?? []),
  ]);
}

function toMediaItems(post: FacebookPost): MediaItem[] {
  const permalink = post.permalink_url;
  if (!permalink) return [];
  const videos = collectVideoAttachments(post.attachments?.data ?? []);
  if (!videos.length) return [];
  return videos.map((attachment, index) => ({
    id: `facebook:${post.id}:${index}`,
    platformId: "facebook-page-videos",
    title: post.message?.split("\n")[0]?.slice(0, 140) || "Facebook video",
    creator: "Connected Facebook Page",
    url: permalink,
    embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(permalink)}&show_text=0`,
    thumbnail: attachment.media?.image?.src,
    description: post.message,
    publishedAt: post.created_time,
    isLive: false,
    kind: "long",
  }));
}

async function fetchVideos(): Promise<MediaItem[]> {
  const pageId = requireEnv("FACEBOOK_PAGE_ID");
  const token = requireEnv("FACEBOOK_PAGE_ACCESS_TOKEN");
  const url = buildUrl(`${API_BASE}/${encodeURIComponent(pageId)}/feed`, {
    fields: "id,message,created_time,permalink_url,attachments{media_type,media,url,target,subattachments}",
    limit: "50",
    access_token: token,
  });
  const response = await requestJson<FacebookFeedResponse>(url, { revalidate: 300 });
  return (response.data ?? []).flatMap(toMediaItems);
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

export const facebookProvider: Provider = {
  id: "facebook-page-videos",
  name: "Facebook Videos",
  requiredEnv: ["FACEBOOK_PAGE_ID", "FACEBOOK_PAGE_ACCESS_TOKEN"],
  feeds: ["trending", "latest", "popular", "shorts", "live"],
  countries: "all",
  fetchFeed: feed,
  fetchSearch: search,
};
