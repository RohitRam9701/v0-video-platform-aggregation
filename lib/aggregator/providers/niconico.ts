import { buildUrl, requestJson } from "../http";
import type { MediaItem } from "../types";
import { isoFromDate, kindFor } from "../utils";
import type { Provider } from "./base";

const API_URL = "https://api.search.nicovideo.jp/api/v2/snapshot/video/contents/search";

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

export const niconicoProvider: Provider = {
  id: "niconico",
  name: "Niconico",
  requiredEnv: [],
  feeds: [],
  countries: ["JP", "WORLD"],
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
