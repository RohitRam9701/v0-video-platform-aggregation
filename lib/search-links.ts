import type { Platform } from "@/lib/platforms";

/** Search URL templates for platforms we can't query through an API. `{q}` is replaced by the encoded query. */
const TEMPLATES: Record<string, string> = {
  youtube: "https://www.youtube.com/results?search_query={q}",
  "youtube-shorts": "https://www.youtube.com/results?search_query={q}%20%23shorts",
  tiktok: "https://www.tiktok.com/search?q={q}",
  twitch: "https://www.twitch.tv/search?term={q}",
  vimeo: "https://vimeo.com/search?q={q}",
  dailymotion: "https://www.dailymotion.com/search/{q}",
  "facebook-watch": "https://www.facebook.com/watch/search/?q={q}",
  "reddit-video": "https://www.reddit.com/search/?q={q}&type=link",
  "x-video": "https://x.com/search?q={q}&f=video",
  "linkedin-video": "https://www.linkedin.com/search/results/videos/?keywords={q}",
  "pinterest-video": "https://www.pinterest.com/search/videos/?q={q}",
  rumble: "https://rumble.com/search/video?q={q}",
  kick: "https://kick.com/search?query={q}",
  bilibili: "https://search.bilibili.com/all?keyword={q}",
  niconico: "https://www.nicovideo.jp/search/{q}",
  "naver-tv": "https://search.naver.com/search.naver?where=video&query={q}",
  afreecatv: "https://www.afreecatv.com/search?szSearchType=total&szKeyword={q}",
  rutube: "https://rutube.ru/search/?query={q}",
  "vk-video": "https://vk.com/video?q={q}",
  peertube: "https://sepiasearch.org/search?search={q}",
  odysee: "https://odysee.com/$/search?q={q}",
  crunchyroll: "https://www.crunchyroll.com/search?q={q}",
  trovo: "https://trovo.live/search?q={q}",
  zee5: "https://www.zee5.com/search?q={q}",
  "internet-archive": "https://archive.org/search?query={q}&sin=TXT",
  tubi: "https://tubitv.com/search/{q}",
  ted: "https://www.ted.com/search?q={q}",
  vevo: "https://www.vevo.com/search?q={q}",
  bitchute: "https://www.bitchute.com/search/?query={q}&kind=video",
};

/** Returns a search URL for the platform, or its home page when it has no known search URL. */
export function platformSearchUrl(platform: Platform, query: string): { url: string; isSearch: boolean } {
  const template = TEMPLATES[platform.id];
  if (!template) return { url: platform.url, isSearch: false };
  return { url: template.replace("{q}", encodeURIComponent(query)), isSearch: true };
}
