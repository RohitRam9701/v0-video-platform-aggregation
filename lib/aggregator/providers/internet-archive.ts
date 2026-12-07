import type { CountryConfig } from "@/lib/countries";
import { buildUrl, requestJson } from "../http";
import type { FeedFilter, MediaItem } from "../types";
import { isoFromDate, kindFor, parseRuntime } from "../utils";
import type { Provider } from "./base";

const API_URL = "https://archive.org/advancedsearch.php";

interface ArchiveDoc {
  identifier: string;
  title?: string;
  description?: string;
  creator?: string | string[];
  downloads?: number;
  date?: string;
  runtime?: string;
}

interface ArchiveResponse {
  response?: { docs?: ArchiveDoc[] };
}

function languageClause(country: CountryConfig): string {
  if (country.archiveLanguages.length === 0) return "";
  const languages = country.archiveLanguages.map((language) => `language:${language}`).join(" OR ");
  return `AND (${languages})`;
}

function toMediaItem(doc: ArchiveDoc): MediaItem {
  const creator = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator;
  const durationSeconds = parseRuntime(doc.runtime);
  return {
    id: `internet-archive:${doc.identifier}`,
    platformId: "internet-archive",
    title: doc.title ?? doc.identifier,
    creator: creator ?? "Internet Archive",
    url: `https://archive.org/details/${doc.identifier}`,
    embedUrl: `https://archive.org/embed/${doc.identifier}`,
    thumbnail: `https://archive.org/services/img/${doc.identifier}`,
    description: doc.description,
    durationSeconds,
    views: doc.downloads,
    publishedAt: isoFromDate(doc.date),
    isLive: false,
    kind: kindFor(durationSeconds),
  };
}

async function search(query: string, country: CountryConfig, sort: string): Promise<MediaItem[]> {
  const data = await requestJson<ArchiveResponse>(
    buildUrl(API_URL, {
      q: `(${query}) AND mediatype:movies ${languageClause(country)}`.trim(),
      "fl[]": ["identifier", "title", "description", "creator", "downloads", "date", "runtime"],
      "sort[]": sort,
      rows: "30",
      output: "json",
    }),
    { revalidate: 900 },
  );
  return (data.response?.docs ?? []).map(toMediaItem);
}

function sortFor(filter: FeedFilter): string | undefined {
  switch (filter) {
    case "trending":
    case "popular":
      return "downloads desc";
    case "latest":
      return "date desc";
    default:
      return undefined;
  }
}

export const internetArchiveProvider: Provider = {
  id: "internet-archive",
  name: "Internet Archive",
  requiredEnv: [],
  feeds: ["trending", "latest", "popular"],
  countries: ["IN", "WORLD"],
  fetchFeed: async (filter, country) => {
    const sort = sortFor(filter);
    return sort ? search("*:*", country, sort) : [];
  },
  fetchSearch: (query, country) => search(query, country, "downloads desc"),
};
