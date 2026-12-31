"use client";

import { getCountry, type ContinentId } from "@/lib/countries";

export type SearchEngineKind = "web" | "metasearch" | "video" | "social" | "academic" | "encyclopedia";

export interface SearchEngine {
  id: string;
  name: string;
  /** Continent this engine is primary in, or "global". */
  continent: ContinentId | "global";
  /** Country codes this engine is personalised for (empty/undefined = global). */
  countryCodes?: string[];
  /** Search category for the Atlas engine directory. */
  kind?: SearchEngineKind;
  /** Build a search URL, personalised by country code. */
  searchUrl: (query: string, countryCode: string) => string;
}

// Google country TLDs for personalised, country-specific results.
const GOOGLE_TLDS: Record<string, string> = {
  IN: "co.in", BR: "com.br", JP: "co.jp", CN: "com.cn", KR: "co.kr",
  DE: "de", FR: "fr", GB: "co.uk", ES: "es", IT: "it", NL: "nl",
  RU: "ru", TR: "com.tr", CA: "ca", MX: "com.mx", AU: "com.au", NZ: "co.nz",
  ZA: "co.za", EG: "com.eg", TH: "co.th", VN: "com.vn", ID: "co.id",
  PH: "com.ph", SG: "com.sg", MY: "com.my", PK: "com.pk", AR: "com.ar",
  CL: "cl", CO: "com.co", PE: "com.pe", UA: "com.ua", PL: "pl", SE: "se",
  US: "com",
};

// Bing country markets (cc parameter).
const BING_MARKETS: Record<string, string> = {
  IN: "en-IN", BR: "pt-BR", JP: "ja-JP", CN: "zh-CN", KR: "ko-KR",
  DE: "de-DE", FR: "fr-FR", GB: "en-GB", ES: "es-ES", IT: "it-IT", NL: "nl-NL",
  RU: "ru-RU", TR: "tr-TR", CA: "en-CA", MX: "es-MX", AU: "en-AU", NZ: "en-NZ",
  ZA: "en-ZA", EG: "ar-EG", TH: "th-TH", VN: "vi-VN", ID: "id-ID",
  US: "en-US", AR: "es-AR", CL: "es-CL", CO: "es-CO", PE: "es-PE",
};

const googleTld = (countryCode: string) => GOOGLE_TLDS[countryCode] ?? "com";
const bingMarket = (countryCode: string) => BING_MARKETS[countryCode] ?? "en-US";
const q = (query: string) => encodeURIComponent(query);

/**
 * Search engine registry built from the user's bookmarks.
 * Directories, tool roundups, browser utilities and duplicate entries are
 * intentionally excluded. Country-specific engines are included only for
 * their relevant markets; global engines remain available everywhere.
 *
 * These URL builders are ready for outbound search integration. The current
 * Atlas client-side demo still ranks its local platform catalog rather than
 * fetching live results from these providers.
 */
export const SEARCH_ENGINES: SearchEngine[] = [
  // General-purpose global search.
  { id: "google", name: "Google", continent: "global", kind: "web", searchUrl: (query, cc) => `https://www.google.${googleTld(cc)}/search?q=${q(query)}&gl=${cc}` },
  { id: "bing", name: "Bing", continent: "global", kind: "web", searchUrl: (query, cc) => `https://www.bing.com/search?q=${q(query)}&cc=${cc}&setlang=${bingMarket(cc)}` },
  { id: "yahoo", name: "Yahoo Search", continent: "global", kind: "web", countryCodes: ["US", "CA", "FR", "DE", "GB", "BR", "IN"], searchUrl: (query, cc) => `https://search.yahoo.com/search?p=${q(query)}&fr=${cc.toLowerCase()}` },
  { id: "duckduckgo", name: "DuckDuckGo", continent: "global", kind: "web", searchUrl: (query, cc) => `https://duckduckgo.com/?q=${q(query)}&kl=${cc.toLowerCase()}-en` },
  { id: "duckduckgo-lite", name: "DuckDuckGo Lite", continent: "global", kind: "web", searchUrl: (query) => `https://lite.duckduckgo.com/lite/?q=${q(query)}` },
  { id: "brave", name: "Brave Search", continent: "global", kind: "web", searchUrl: (query, cc) => `https://search.brave.com/search?q=${q(query)}&country=${cc.toLowerCase()}` },
  { id: "ecosia", name: "Ecosia", continent: "global", kind: "web", searchUrl: (query, cc) => `https://www.ecosia.org/search?q=${q(query)}&cc=${cc}` },
  { id: "mojeek", name: "Mojeek", continent: "global", kind: "web", searchUrl: (query) => `https://www.mojeek.com/search?q=${q(query)}` },
  { id: "startpage", name: "Startpage", continent: "global", kind: "web", searchUrl: (query) => `https://www.startpage.com/sp/search?query=${q(query)}` },
  { id: "qwant", name: "Qwant", continent: "europe", kind: "web", searchUrl: (query, cc) => `https://www.qwant.com/?q=${q(query)}&l=${cc.toLowerCase()}` },
  { id: "onesearch", name: "OneSearch", continent: "global", kind: "web", searchUrl: (query) => `https://www.onesearch.com/search?q=${q(query)}` },
  { id: "swisscows", name: "Swisscows", continent: "europe", kind: "web", searchUrl: (query) => `https://swisscows.com/en/web?query=${q(query)}` },
  { id: "kagi", name: "Kagi", continent: "global", kind: "web", searchUrl: (query) => `https://kagi.com/search?q=${q(query)}` },
  { id: "yep", name: "Yep", continent: "global", kind: "web", searchUrl: (query) => `https://yep.com/web?q=${q(query)}` },
  { id: "presearch", name: "Presearch", continent: "global", kind: "web", searchUrl: (query) => `https://presearch.com/search?q=${q(query)}` },
  { id: "gibiru", name: "Gibiru", continent: "global", kind: "web", searchUrl: (query) => `https://gibiru.com/results.html?q=${q(query)}` },
  { id: "oscobo", name: "Oscobo", continent: "europe", kind: "web", searchUrl: (query) => `https://www.oscobo.com/search?q=${q(query)}` },
  { id: "privacywall", name: "PrivacyWall", continent: "global", kind: "web", searchUrl: (query) => `https://www.privacywall.org/search/secure?q=${q(query)}` },
  { id: "ghostery", name: "Ghostery Private Search", continent: "global", kind: "web", searchUrl: (query) => `https://www.ghostery.com/search?q=${q(query)}` },
  { id: "ask", name: "Ask", continent: "north-america", kind: "web", searchUrl: (query) => `https://www.ask.com/web?q=${q(query)}` },
  { id: "aol", name: "AOL Search", continent: "north-america", kind: "web", searchUrl: (query) => `https://search.aol.com/aol/search?q=${q(query)}` },
  { id: "lycos", name: "Lycos", continent: "north-america", kind: "web", searchUrl: (query) => `https://search.lycos.com/web/?q=${q(query)}` },
  { id: "excite", name: "Excite", continent: "north-america", kind: "web", searchUrl: (query) => `https://results.excite.com/serp?q=${q(query)}` },
  { id: "webcrawler", name: "WebCrawler", continent: "north-america", kind: "web", searchUrl: (query) => `https://www.webcrawler.com/serp?q=${q(query)}` },
  { id: "gigablast", name: "Gigablast", continent: "north-america", kind: "web", searchUrl: (query) => `https://gigablast.com/search?q=${q(query)}` },
  { id: "search-com", name: "Search.com", continent: "north-america", kind: "web", searchUrl: (query) => `https://www.search.com/web?q=${q(query)}` },

  // Metasearch engines and self-hostable/federated search frontends.
  { id: "dogpile", name: "Dogpile", continent: "north-america", kind: "metasearch", searchUrl: (query) => `https://www.dogpile.com/serp?q=${q(query)}` },
  { id: "metager", name: "MetaGer", continent: "europe", kind: "metasearch", searchUrl: (query) => `https://metager.org/meta/meta.ger3?eingabe=${q(query)}` },
  { id: "searxng-garuda", name: "Garuda SearXNG", continent: "global", kind: "metasearch", searchUrl: (query) => `https://searx.garudalinux.org/search?q=${q(query)}` },
  { id: "searx-thegpm", name: "SearX (TheGPM)", continent: "global", kind: "metasearch", searchUrl: (query) => `https://searx.thegpm.org/search?q=${q(query)}` },
  { id: "metasearx", name: "MetaSearx", continent: "global", kind: "metasearch", searchUrl: (query) => `https://metasearx.com/search?q=${q(query)}` },
  { id: "whoogle-garuda", name: "Garuda Whoogle", continent: "global", kind: "metasearch", searchUrl: (query) => `https://search.garudalinux.org/search?q=${q(query)}` },
  { id: "yacy", name: "YaCy", continent: "global", kind: "metasearch", searchUrl: (query) => `https://yacy.net/search.html?query=${q(query)}` },

  // Country and language-focused engines from the bookmarks.
  { id: "baidu", name: "Baidu", continent: "asia", countryCodes: ["CN"], kind: "web", searchUrl: (query) => `https://www.baidu.com/s?wd=${q(query)}` },
  { id: "sogou", name: "Sogou", continent: "asia", countryCodes: ["CN"], kind: "web", searchUrl: (query) => `https://www.sogou.com/web?query=${q(query)}` },
  { id: "so360", name: "360 Search", continent: "asia", countryCodes: ["CN"], kind: "web", searchUrl: (query) => `https://www.so.com/s?q=${q(query)}` },
  { id: "yandex", name: "Yandex", continent: "europe", countryCodes: ["RU", "UA", "BY", "KZ"], kind: "web", searchUrl: (query, cc) => `https://yandex.${cc === "RU" ? "ru" : "com"}/search/?text=${q(query)}` },
  { id: "naver", name: "Naver", continent: "asia", countryCodes: ["KR"], kind: "web", searchUrl: (query) => `https://search.naver.com/search.naver?query=${q(query)}` },
  { id: "yahoo-jp", name: "Yahoo Japan", continent: "asia", countryCodes: ["JP"], kind: "web", searchUrl: (query) => `https://search.yahoo.co.jp/search?p=${q(query)}` },
  { id: "qmamu", name: "Qmamu", continent: "asia", countryCodes: ["IN"], kind: "web", searchUrl: (query) => `https://qmamu.com/search?q=${q(query)}` },
  { id: "ibharat", name: "iBharat", continent: "asia", countryCodes: ["IN"], kind: "web", searchUrl: (query) => `https://ibharat.org/search?q=${q(query)}` },
  { id: "suasive", name: "Suasive", continent: "asia", countryCodes: ["IN"], kind: "web", searchUrl: (query) => `https://www.suasive.in/search?q=${q(query)}` },

  // Video, footage and social search tools from Image&VideoSearch bookmarks.
  { id: "google-video", name: "Google Advanced Video Search", continent: "global", kind: "video", searchUrl: (query, cc) => `https://www.google.com/search?tbm=vid&q=${q(query)}&gl=${cc}` },
  { id: "video-361", name: "361 Video Search", continent: "asia", kind: "video", searchUrl: (query) => `https://v.361.me/?q=${q(query)}` },
  { id: "footage-net", name: "Footage.net", continent: "north-america", kind: "video", searchUrl: (query) => `https://www.footage.net/search/?q=${q(query)}` },
  { id: "tvw-video", name: "TVW Video Search", continent: "north-america", kind: "video", searchUrl: (query) => `https://tvw.org/?s=${q(query)}` },
  { id: "social-searcher", name: "Social Searcher", continent: "global", kind: "social", searchUrl: (query) => `https://www.social-searcher.com/google-social-search/?q=${q(query)}` },
  { id: "wikipedia", name: "Wikipedia", continent: "global", kind: "encyclopedia", searchUrl: (query) => `https://en.wikipedia.org/w/index.php?search=${q(query)}` },
];

/** Search engines personalised to a country (regional + global). */
export function getSearchEnginesForCountry(countryCode: string): SearchEngine[] {
  return SEARCH_ENGINES.filter(
    (engine) =>
      !engine.countryCodes ||
      engine.countryCodes.includes(countryCode) ||
      engine.continent === "global",
  );
}

/** All search engines used across a continent (union of its countries + global). */
export function getSearchEnginesForContinent(continent: ContinentId): SearchEngine[] {
  const codes = Object.keys(GOOGLE_TLDS);
  return SEARCH_ENGINES.filter(
    (engine) =>
      engine.continent === continent ||
      engine.continent === "global" ||
      (engine.countryCodes ?? []).some((code) => {
        const country = getCountry(code);
        return country.continent === continent;
      }) ||
      codes.some((code) => getCountry(code).continent === continent),
  );
}
