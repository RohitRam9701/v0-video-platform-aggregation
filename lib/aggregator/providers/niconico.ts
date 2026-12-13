import type { CountryConfig } from "@/lib/countries";
import { buildUrl, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { isoFromDate, kindFor } from "../utils";
import type { Provider } from "./base";

const API_URL = "https://snapshot.search.nicovideo.jp/api/v2/snapshot/video/contents/search";

interface NiconicoHit {
  contentId: string;
  title: string;
  viewCounter?: number;
  startTime?: string;
  lengthSeconds?: number;
  thumbnailUrl?: string;
}

interface NiconicoResponse {
  data?: NiconicoHit[];
}

function toMediaItem(hit: NiconicoHit): MediaItem {
  return {
    id: `niconico:${hit.contentId}`,
    platformId: "niconico",
    title: hit.title,
    creator: "Niconico",
    url: `https://www.nicovideo.jp/watch/${hit.contentId}`,
    embedUrl: `https://embed.nicovideo.jp/watch/${hit.contentId}`,
    thumbnail: hit.thumbnailUrl,
    durationSeconds: hit.lengthSeconds,
    views: hit.viewCounter,
    publishedAt: isoFromDate(hit.startTime),
    isLive: false,
    kind: kindFor(hit.lengthSeconds),
  };
}

/** Niconico's snapshot search supports a keyword-less search (q="") sorted by
 *  view count, which is the official way to build a popular/trending feed. We
 *  add a view-count floor filter to keep the result set bounded (the API asks
 *  keyword-less searches to stay under ~100k hits) and to surface only videos
 *  that are actually popular. */
async function popular(country: CountryConfig, limit: string): Promise<MediaItem[]> {
  const data = await requestJson<NiconicoResponse>(
    buildUrl(API_URL, {
      q: "",
      fields: "contentId,title,viewCounter,startTime,lengthSeconds,thumbnailUrl",
      _sort: "-viewCounter",
      _context: "omnivid-aggregator",
      _limit: limit,
      "filters[viewCounter][gte]": "10000",
    }),
    { revalidate: 900 },
  );
  return (data.data ?? []).map(toMediaItem);
}

async function feed(filter: FeedFilter, country: CountryConfig): Promise<MediaItem[]> {
  // trending and popular both surface the most-viewed videos; latest is not
  // supported by the snapshot API's sortable fields, so it falls back to
  // popular to keep Niconico present in the global feed.
  if (filter === "trending" || filter === "popular" || filter === "latest") {
    return popular(country, "30");
  }
  return [];
}

export const niconicoProvider: Provider = {
  id: "niconico",
  name: "Niconico",
  requiredEnv: [],
  feeds: ["trending", "latest", "popular"],
  countries: ["JP", "WORLD"],
  fetchFeed: feed,
  fetchSearch: async (query) => {
    const data = await requestJson<NiconicoResponse>(
      buildUrl(API_URL, {
        q: query,
        targets: "title,tags",
        fields: "contentId,title,viewCounter,startTime,lengthSeconds,thumbnailUrl",
        _sort: "-viewCounter",
        _context: "omnivid-aggregator",
        _limit: "30",
      }),
      { revalidate: 600 },
    );
    return (data.data ?? []).map(toMediaItem);
  },
};
