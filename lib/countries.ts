export type CountryCode = "IN" | "US" | "GB" | "JP" | "KR" | "BR" | "WORLD";

export interface CountryConfig {
  code: CountryCode;
  name: string;
  /** Plain place name, used where a platform has no country filter. */
  keyword: string;
  /** ISO 639-1 languages for language-filtered feeds (Twitch, PeerTube, X). */
  languages: readonly string[];
  /** Subreddits whose video posts make up the Reddit feed. */
  redditSubs: readonly string[];
  /** Internet Archive language names used for regional films. */
  archiveLanguages: readonly string[];
}

export const DEFAULT_COUNTRY: CountryCode = "IN";

export const COUNTRIES: readonly CountryConfig[] = [
  {
    code: "IN",
    name: "India",
    keyword: "India",
    languages: ["hi", "en"],
    redditSubs: ["india", "bollywood", "IndiaSpeaks"],
    archiveLanguages: ["hindi", "tamil", "telugu", "bengali"],
  },
  {
    code: "US",
    name: "United States",
    keyword: "United States",
    languages: ["en"],
    redditSubs: ["videos"],
    archiveLanguages: [],
  },
  {
    code: "GB",
    name: "United Kingdom",
    keyword: "United Kingdom",
    languages: ["en"],
    redditSubs: ["unitedkingdom", "videos"],
    archiveLanguages: [],
  },
  {
    code: "JP",
    name: "Japan",
    keyword: "Japan",
    languages: ["ja"],
    redditSubs: ["japan", "videos"],
    archiveLanguages: [],
  },
  {
    code: "KR",
    name: "South Korea",
    keyword: "Korea",
    languages: ["ko"],
    redditSubs: ["korea", "videos"],
    archiveLanguages: [],
  },
  {
    code: "BR",
    name: "Brazil",
    keyword: "Brazil",
    languages: ["pt"],
    redditSubs: ["brasil", "videos"],
    archiveLanguages: [],
  },
  {
    code: "WORLD",
    name: "Worldwide",
    keyword: "",
    languages: [],
    redditSubs: ["videos"],
    archiveLanguages: [],
  },
];

export function getCountry(code: string | null | undefined): CountryConfig {
  return COUNTRIES.find((country) => country.code === code) ?? COUNTRIES[0];
}

export function isCountryCode(value: string): value is CountryCode {
  return COUNTRIES.some((country) => country.code === value);
}
