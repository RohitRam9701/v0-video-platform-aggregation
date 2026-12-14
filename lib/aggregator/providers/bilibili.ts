import { createHash } from "node:crypto";
import type { CountryConfig } from "@/lib/countries";
import { buildUrl, ProviderError, requestJson, type QueryParams } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { kindFor, parseRuntime } from "../utils";
import type { Provider } from "./base";

const POPULAR_URL = "https://api.bilibili.com/x/web-interface/popular?ps=30&pn=1";

/** WBI signing shuffle table (from Bilibili's web JS). */
const MIXIN_KEY_ENC_TAB = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
  33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40,
  61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62,
  11, 36, 20, 34, 44, 52,
];

const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

interface BilibiliVideo {
  bvid: string;
  title: string;
  pic?: string;
  /** Popular feed: number. Search results: string like "39:58:14". */
  duration?: number | string;
  owner?: { name?: string };
  /** Popular feed: desc. Search results: description (with HTML <em> tags). */
  desc?: string;
  description?: string;
  /** Popular feed: owner.name. Search results: author (flat string). */
  author?: string;
  /** Popular feed: stat.view. Search results: play (flat number). */
  stat?: { view?: number; like?: number; danmaku?: number };
  play?: number;
  /** Search results: like (flat number). Popular feed: stat.like. */
  like?: number;
  video_review?: number;
  pubdate?: number;
  tag?: string;
}

interface BilibiliPopularResponse {
  code: number;
  message?: string;
  data?: { list?: BilibiliVideo[] };
}

interface BilibiliSearchResponse {
  code: number;
  message?: string;
  data?: { result?: BilibiliVideo[] };
}

interface BilibiliNavResponse {
  code: number;
  message?: string;
  data?: {
    wbi_img?: { img_url?: string; sub_url?: string };
  };
}

interface BilibiliSpiResponse {
  code: number;
  data?: { b_3?: string; b_4?: string };
}

/** Normalize a Bilibili picture URL to a safe https URL. Handles protocol
 *  relative (//host/path) and http:// prefixes. Returns undefined when absent. */
export function normalizePic(pic?: string): string | undefined {
  if (!pic) return undefined;
  return pic.replace(/^http:/, "https:").replace(/^\/\//, "https://");
}

/** Strips HTML tags (e.g. <em class="keyword">…</em>) from Bilibili titles. */
function stripHtml(text: string): string {
  return text.replace(/<[^>]*>/g, "");
}

function toMediaItem(video: BilibiliVideo): MediaItem {
  const durationSeconds =
    typeof video.duration === "number"
      ? video.duration
      : parseRuntime(typeof video.duration === "string" ? video.duration : undefined);
  // Search results title contains <em> highlight tags; popular feed is plain.
  const title = stripHtml(video.title);
  // Search results use `author`; popular feed uses `owner.name`.
  const creator = video.author ?? video.owner?.name ?? "Bilibili";
  // Search results use flat `play`/`like`; popular feed uses stat.view/stat.like.
  const views = video.stat?.view ?? video.play;
  const likes = video.stat?.like ?? video.like;
  return {
    id: `bilibili:${video.bvid}`,
    platformId: "bilibili",
    title,
    creator,
    url: `https://www.bilibili.com/video/${video.bvid}`,
    thumbnail: normalizePic(video.pic),
    embedUrl: `https://player.bilibili.com/player.html?bvid=${video.bvid}&high_quality=1`,
    description: video.description ?? video.desc,
    durationSeconds,
    views,
    likes,
    tags: video.tag?.split(/[,，]/).filter(Boolean) ?? undefined,
    publishedAt: video.pubdate ? new Date(video.pubdate * 1000).toISOString() : undefined,
    isLive: false,
    kind: kindFor(durationSeconds),
  };
}

async function popular(): Promise<MediaItem[]> {
  const data = await requestJson<BilibiliPopularResponse>(POPULAR_URL, {
    headers: {
      "User-Agent": BROWSER_USER_AGENT,
      Referer: "https://www.bilibili.com",
    },
    revalidate: 900,
  });
  if (data.code !== 0) throw new ProviderError(data.message ?? `Bilibili error ${data.code}`);
  return (data.data?.list ?? []).map(toMediaItem);
}

/** Extracts the 32-char key from a wbi image URL (last path segment, no ext). */
function keyFromUrl(url?: string): string {
  if (!url) return "";
  const name = url.split("/").pop()?.split(".")[0] ?? "";
  return name;
}

/** Builds the mixin key by applying the shuffle table to img_key + sub_key. */
function getMixinKey(imgKey: string, subKey: string): string {
  const raw = imgKey + subKey;
  return MIXIN_KEY_ENC_TAB.map((i) => raw[i]).join("").slice(0, 32);
}

/**
 * Computes the WBI signature for a set of query params.
 * Adds wts, sorts, URL-encodes, joins with &, then MD5s encoded + mixinKey.
 *
 * Per the official WBI spec:
 *   1. Add wts (Unix seconds).
 *   2. Sort params by key ascending.
 *   3. URL-encode each key and value (encodeURIComponent; values have
 *      !'()* stripped before encoding).
 *   4. Join as "k1=v1&k2=v2&..." (NOT empty-concatenated).
 *   5. w_rid = MD5(encoded + mixinKey) — mixinKey is appended AFTER the
 *      encoded query string, not before.
 */
function wbiSign(params: QueryParams, mixinKey: string): Record<string, string> {
  const signed: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    signed[key] = Array.isArray(value) ? value.join(",") : String(value);
  }
  signed.wts = String(Math.floor(Date.now() / 1000));
  // Sort by key, then build the URL-encoded query string for hashing.
  const keys = Object.keys(signed).sort();
  const chrFilter = /[!'()*]/g;
  const encoded = keys
    .map((k) => {
      const value = signed[k].replace(chrFilter, "");
      return `${encodeURIComponent(k)}=${encodeURIComponent(value)}`;
    })
    .join("&");
  // w_rid = MD5(encoded_query + mixinKey) — mixinKey appended AFTER.
  const wRid = createHash("md5").update(encoded + mixinKey).digest("hex");
  signed.w_rid = wRid;
  return signed;
}

/**
 * Fetches a buvid3 cookie from Bilibili's fingerprint endpoint (no signing
 * needed). Required for search since 2025-06-27.
 */
async function getBuvid3(): Promise<string> {
  const data = await requestJson<BilibiliSpiResponse>(
    "https://api.bilibili.com/x/frontend/finger/spi",
    {
      headers: { "User-Agent": BROWSER_USER_AGENT },
      revalidate: 3600,
    },
  );
  if (data.code !== 0 || !data.data?.b_3) {
    throw new ProviderError("Bilibili fingerprint endpoint returned no buvid3");
  }
  return data.data.b_3;
}

/** Fetches the WBI img/sub keys from the nav endpoint (no signing needed). */
async function getWbiKeys(): Promise<{ imgKey: string; subKey: string }> {
  const data = await requestJson<BilibiliNavResponse>(
    "https://api.bilibili.com/x/web-interface/nav",
    { headers: { "User-Agent": BROWSER_USER_AGENT }, revalidate: 3600 },
  );
  if (data.code !== 0) {
    throw new ProviderError(data.message ?? `Bilibili nav error ${data.code}`);
  }
  return {
    imgKey: keyFromUrl(data.data?.wbi_img?.img_url),
    subKey: keyFromUrl(data.data?.wbi_img?.sub_url),
  };
}

async function searchVideos(keyword: string, country: CountryConfig): Promise<MediaItem[]> {
  const [buvid3, keys] = await Promise.all([getBuvid3(), getWbiKeys()]);
  const mixinKey = getMixinKey(keys.imgKey, keys.subKey);

  const params: QueryParams = {
    search_type: "video",
    keyword,
    page: "1",
    order: "totalrank",
  };
  const signed = wbiSign(params, mixinKey);

  const data = await requestJson<BilibiliSearchResponse>(
    buildUrl("https://api.bilibili.com/x/web-interface/wbi/search/type", signed),
    {
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        Referer: "https://search.bilibili.com",
        Cookie: `buvid3=${buvid3}`,
      },
      revalidate: 600,
    },
  );
  if (data.code !== 0) throw new ProviderError(data.message ?? `Bilibili search error ${data.code}`);
  return (data.data?.result ?? []).map(toMediaItem);
}

export const bilibiliProvider: Provider = {
  id: "bilibili",
  name: "Bilibili",
  requiredEnv: [],
  feeds: ["trending"],
  countries: ["WORLD"],
  fetchFeed: async (filter: FeedFilter) => (filter === "trending" ? popular() : []),
  fetchSearch: (query) => searchVideos(query, { code: "WORLD" } as CountryConfig),
};
