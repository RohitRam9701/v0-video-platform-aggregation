/**
 * ATLAS — OmniVid Discovery Agent.
 *
 * A client-side agent that searches for NEW video-platform websites across
 * both Normal Mode and Adult Mode. Atlas searches through every relevant
 * search engine, personalised per country and continent: each country has its
 * own search engines (Google country TLD, Bing country market, regional
 * engines like Baidu/Yandex/Naver, plus global engines), and the same engine
 * can surface different results for different countries/continents.
 *
 * Atlas is a local stand-in (like the rule-based AI customization): it runs a
 * personalised, country-code-driven search over a built-in catalog of video
 * platforms, scoring results by how well they match the selected country,
 * continent, category and mode — the way a real cross-engine, cross-country
 * search would. Discovered sites can be added to the live platform list
 * (Normal Mode) or adult site list (Adult Mode) so they become usable in the
 * app.
 *
 * No external services or API keys are required — persistence is localStorage,
 * matching the rest of the OmniVid architecture.
 */

import { isHydrated } from "@/lib/hydration";
import { CONTINENTS, getCountry, isCountryCode, type ContinentId } from "@/lib/countries";
import { addRuntimeAdultSite, removeRuntimeAdultSite } from "@/lib/adult-sites";
import {
  addRuntimePlatform,
  removeRuntimePlatform,
  type PlatformRegion,
} from "@/lib/platforms";

/** The agent's name. */
export const AGENT_NAME = "Atlas";

export type DiscoveryMode = "normal" | "adult";

/* --------------------------------- search engines ------------------------------ */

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

/* ------------------------------- platform catalog ----------------------------- */

export interface CatalogSite {
  id: string;
  name: string;
  url: string;
  mode: DiscoveryMode;
  category: string;
  country: string;
  countryCode: string;
  continent: ContinentId;
  description: string;
  /** Extra search terms used when matching. */
  tags: string[];
}

/**
 * A built-in catalog of known video platforms across continents and both
 * modes. Atlas searches this catalog, personalised by country/continent.
 */
export const PLATFORM_CATALOG: CatalogSite[] = [
  // ---- Normal mode: global / API platforms ----
  { id: "youtube", name: "YouTube", url: "https://www.youtube.com", mode: "normal", category: "long-form", country: "United States", countryCode: "US", continent: "north-america", description: "The world's largest video platform.", tags: ["video", "streaming", "shorts", "live"] },
  { id: "dailymotion", name: "Dailymotion", url: "https://www.dailymotion.com", mode: "normal", category: "long-form", country: "France", countryCode: "FR", continent: "europe", description: "Public video platform with country-level trending.", tags: ["video", "streaming"] },
  { id: "vimeo", name: "Vimeo", url: "https://vimeo.com", mode: "normal", category: "long-form", country: "United States", countryCode: "US", continent: "north-america", description: "Creator-focused video hosting.", tags: ["video", "creator"] },
  { id: "peertube", name: "PeerTube", url: "https://joinpeertube.org", mode: "normal", category: "long-form", country: "Federated", countryCode: "GL", continent: "asia", description: "Federated, open-source video network.", tags: ["video", "federated", "open-source"] },
  { id: "odysee", name: "Odysee", url: "https://odysee.com", mode: "normal", category: "long-form", country: "United States", countryCode: "US", continent: "north-america", description: "Decentralized video on the LBRY network.", tags: ["video", "decentralized"] },
  { id: "archive", name: "Internet Archive", url: "https://archive.org/details/movies", mode: "normal", category: "long-form", country: "United States", countryCode: "US", continent: "north-america", description: "Public-domain and archival films.", tags: ["video", "archive", "free"] },
  { id: "twitch", name: "Twitch", url: "https://www.twitch.tv", mode: "normal", category: "live", country: "United States", countryCode: "US", continent: "north-america", description: "Live streaming for creators and games.", tags: ["live", "streaming", "games"] },
  { id: "mixcloud", name: "Mixcloud", url: "https://www.mixcloud.com", mode: "normal", category: "long-form", country: "United Kingdom", countryCode: "GB", continent: "europe", description: "Audio streaming and podcasts.", tags: ["audio", "podcast"] },
  { id: "soundcloud", name: "SoundCloud", url: "https://soundcloud.com", mode: "normal", category: "long-form", country: "Germany", countryCode: "DE", continent: "europe", description: "Audio and music streaming.", tags: ["audio", "music"] },
  { id: "ted", name: "TED", url: "https://www.ted.com", mode: "normal", category: "long-form", country: "United States", countryCode: "US", continent: "north-america", description: "Ideas and talks videos.", tags: ["talks", "education"] },

  // ---- Normal mode: Asia ----
  { id: "bilibili", name: "Bilibili", url: "https://www.bilibili.com", mode: "normal", category: "long-form", country: "China", countryCode: "CN", continent: "asia", description: "Chinese video platform for creators and anime.", tags: ["video", "anime", "creator"] },
  { id: "niconico", name: "NicoNico", url: "https://www.nicovideo.jp", mode: "normal", category: "long-form", country: "Japan", countryCode: "JP", continent: "asia", description: "Japanese video sharing community.", tags: ["video", "community"] },
  { id: "youku", name: "Youku", url: "https://www.youku.com", mode: "normal", category: "long-form", country: "China", countryCode: "CN", continent: "asia", description: "Chinese video streaming service.", tags: ["video", "streaming"] },
  { id: "iqiyi", name: "iQIYI", url: "https://www.iqiyi.com", mode: "normal", category: "long-form", country: "China", countryCode: "CN", continent: "asia", description: "Chinese entertainment video platform.", tags: ["video", "streaming", "drama"] },
  { id: "rakuten", name: "Rakuten TV", url: "https://tv.rakuten.co.jp", mode: "normal", category: "long-form", country: "Japan", countryCode: "JP", continent: "asia", description: "Japanese video on-demand service.", tags: ["video", "streaming"] },
  { id: "abema", name: "ABEMA", url: "https://abema.tv", mode: "normal", category: "live", country: "Japan", countryCode: "JP", continent: "asia", description: "Japanese live streaming and video service.", tags: ["live", "streaming"] },
  { id: "vidio", name: "Vidio", url: "https://www.vidio.com", mode: "normal", category: "long-form", country: "Indonesia", countryCode: "ID", continent: "asia", description: "Indonesian video streaming platform.", tags: ["video", "streaming"] },
  { id: "astro", name: "Astro", url: "https://www.astro.com.my", mode: "normal", category: "long-form", country: "Malaysia", countryCode: "MY", continent: "asia", description: "Malaysian broadcasting and streaming.", tags: ["video", "streaming", "live"] },
  { id: "moj", name: "Moj", url: "https://mojapp.in", mode: "normal", category: "short-form", country: "India", countryCode: "IN", continent: "asia", description: "Indian short-form video app.", tags: ["short", "video"] },
  { id: "josh", name: "Josh", url: "https://joshapp.com", mode: "normal", category: "short-form", country: "India", countryCode: "IN", continent: "asia", description: "Indian short vertical video platform.", tags: ["short", "video"] },
  { id: "mxplayer", name: "MX Player", url: "https://www.mxplayer.in", mode: "normal", category: "long-form", country: "India", countryCode: "IN", continent: "asia", description: "Indian video streaming platform.", tags: ["video", "streaming"] },

  // ---- Normal mode: Europe ----
  { id: "rutube", name: "RuTube", url: "https://rutube.ru", mode: "normal", category: "long-form", country: "Russia", countryCode: "RU", continent: "europe", description: "Russian video hosting platform.", tags: ["video", "streaming"] },
  { id: "vk", name: "VK Video", url: "https://vk.com/video", mode: "normal", category: "long-form", country: "Russia", countryCode: "RU", continent: "europe", description: "Russian social video platform.", tags: ["video", "social"] },
  { id: "outplay", name: "Cinemax", url: "https://www.cinemax.com", mode: "normal", category: "long-form", country: "United States", countryCode: "US", continent: "north-america", description: "Movies and series streaming.", tags: ["movies", "streaming"] },

  // ---- Normal mode: Americas ----
  { id: "tubi", name: "Tubi", url: "https://tubitv.com", mode: "normal", category: "long-form", country: "United States", countryCode: "US", continent: "north-america", description: "Free ad-supported movie and TV streaming.", tags: ["movies", "free", "streaming"] },
  { id: "pluto", name: "Pluto TV", url: "https://pluto.tv", mode: "normal", category: "live", country: "United States", countryCode: "US", continent: "north-america", description: "Free live and on-demand streaming.", tags: ["live", "free", "streaming"] },
  { id: "crave", name: "Crave", url: "https://www.crave.ca", mode: "normal", category: "long-form", country: "Canada", countryCode: "CA", continent: "north-america", description: "Canadian streaming service.", tags: ["video", "streaming"] },
  { id: "globoplay", name: "Globoplay", url: "https://globoplay.globo.com", mode: "normal", category: "long-form", country: "Brazil", countryCode: "BR", continent: "south-america", description: "Brazilian video streaming platform.", tags: ["video", "streaming"] },
  { id: "vix", name: "Vix", url: "https://www.vix.com", mode: "normal", category: "short-form", country: "Brazil", countryCode: "BR", continent: "south-america", description: "Brazilian short-form video app.", tags: ["short", "video"] },

  // ---- Normal mode: Oceania / Africa ----
  { id: "9now", name: "9Now", url: "https://9now.com.au", mode: "normal", category: "long-form", country: "Australia", countryCode: "AU", continent: "oceania", description: "Australian streaming service.", tags: ["video", "streaming"] },
  { id: "tnzplus", name: "TVNZ+", url: "https://www.tvnz.co.nz", mode: "normal", category: "long-form", country: "New Zealand", countryCode: "NZ", continent: "oceania", description: "New Zealand streaming service.", tags: ["video", "streaming"] },
  { id: "showmax", name: "Showmax", url: "https://www.showmax.com", mode: "normal", category: "long-form", country: "South Africa", countryCode: "ZA", continent: "africa", description: "South African video streaming service.", tags: ["video", "streaming"] },

  // ---- Adult mode: a representative set across continents/categories ----
  { id: "pornhub", name: "Pornhub", url: "https://www.pornhub.com", mode: "adult", category: "video-platforms", country: "United States", countryCode: "US", continent: "north-america", description: "Large adult video platform.", tags: ["adult", "video"] },
  { id: "xvideos", name: "XVideos", url: "https://www.xvideos.com", mode: "adult", category: "video-platforms", country: "Netherlands", countryCode: "NL", continent: "europe", description: "Adult video platform.", tags: ["adult", "video"] },
  { id: "xnxx", name: "XNXX", url: "https://www.xnxx.com", mode: "adult", category: "video-platforms", country: "France", countryCode: "FR", continent: "europe", description: "Adult video platform.", tags: ["adult", "video"] },
  { id: "youporn", name: "YouPorn", url: "https://www.youporn.com", mode: "adult", category: "video-platforms", country: "United States", countryCode: "US", continent: "north-america", description: "Adult video platform.", tags: ["adult", "video"] },
  { id: "xhamster", name: "xHamster", url: "https://www.xhamster.com", mode: "adult", category: "video-platforms", country: "Netherlands", countryCode: "NL", continent: "europe", description: "Adult video platform with creators.", tags: ["adult", "video", "creator"] },
  { id: "spankbang", name: "SpankBang", url: "https://www.spankbang.com", mode: "adult", category: "video-platforms", country: "United States", countryCode: "US", continent: "north-america", description: "Adult video platform.", tags: ["adult", "video"] },
  { id: "pornhd", name: "PornHD", url: "https://www.pornhd.com", mode: "adult", category: "video-platforms", country: "United States", countryCode: "US", continent: "north-america", description: "HD adult video platform.", tags: ["adult", "hd", "video"] },
  { id: "hqporner", name: "HQPorner", url: "https://hqporner.com", mode: "adult", category: "video-platforms", country: "United States", countryCode: "US", continent: "north-america", description: "Adult video platform.", tags: ["adult", "video"] },
  { id: "camsoda", name: "CamSoda", url: "https://www.camsoda.com", mode: "adult", category: "live-cams", country: "United States", countryCode: "US", continent: "north-america", description: "Adult live cam platform.", tags: ["adult", "live", "cam"] },
  { id: "bongacams", name: "BongaCams", url: "https://www.bongacams.com", mode: "adult", category: "live-cams", country: "Netherlands", countryCode: "NL", continent: "europe", description: "Adult live cam platform.", tags: ["adult", "live", "cam"] },
];

/* ------------------------------- discovery result ----------------------------- */

export interface DiscoveryResult {
  id: string;
  name: string;
  url: string;
  mode: DiscoveryMode;
  category: string;
  country: string;
  countryCode: string;
  continent: ContinentId;
  description: string;
  /** Names of the search engines that would surface this result for the country. */
  engines: string[];
  /** Relevance score (higher = better match). */
  score: number;
  /** Whether the user has already added this site. */
  alreadyAdded: boolean;
}

export interface DiscoverOptions {
  mode: DiscoveryMode;
  category?: string;
  country?: string;
  countryCode?: string;
  continent?: ContinentId;
}

export interface DiscoverySummary {
  agent: string;
  queries: string[];
  enginesUsed: string[];
  country: string;
  countryCode: string;
  continent: string;
  count: number;
}

/** Builds the personalised search queries Atlas runs for a country. */
function buildQueries(opts: DiscoverOptions): string[] {
  const countryName = opts.country ?? (opts.countryCode ? getCountry(opts.countryCode).name : "Worldwide");
  const cc = opts.countryCode ?? "";
  const cat = opts.category && opts.category !== "all" ? opts.category : "video";
  const base = `${cat} platform`;
  const queries = [
    `new ${base} ${countryName}`,
    `${base} website ${countryName}`,
    `watch videos online ${cc || countryName}`,
    `${cat} videos ${cc || countryName}`,
  ];
  return queries;
}

/**
 * The Atlas Discovery Agent. Runs a personalised, country-code-driven search
 * over the platform catalog, scoring results by country/continent/category/mode
 * match — the way a real cross-engine, cross-country search would.
 */
export function discoverWebsites(opts: DiscoverOptions): {
  results: DiscoveryResult[];
  summary: DiscoverySummary;
} {
  const countryCode = opts.countryCode && isCountryCode(opts.countryCode) ? opts.countryCode : "US";
  const country = opts.country ?? getCountry(countryCode).name;
  const continent = opts.continent ?? getCountry(countryCode).continent ?? "asia";
  const engines = getSearchEnginesForCountry(countryCode);
  const engineNames = engines.map((e) => e.name);
  const queries = buildQueries({ ...opts, country, countryCode, continent });

  const results = PLATFORM_CATALOG.filter((site) => site.mode === opts.mode)
    .map((site) => {
      let score = 0;
      // Country match (strongest).
      if (site.countryCode === countryCode) score += 50;
      else if (site.countryCode === "GL" || site.continent === continent) score += 25;
      // Continent match.
      if (site.continent === continent) score += 20;
      // Category match.
      if (opts.category && opts.category !== "all" && site.category === opts.category) score += 15;
      // Tag/query relevance.
      const terms = [site.name, ...site.tags, site.category];
      for (const q of queries) {
        const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
        for (const word of words) {
          if (terms.some((t) => t.toLowerCase().includes(word))) score += 5;
        }
      }
      return {
        id: site.id,
        name: site.name,
        url: site.url,
        mode: site.mode,
        category: site.category,
        country: site.country,
        countryCode: site.countryCode,
        continent: site.continent,
        description: site.description,
        engines: engineNames,
        score,
        alreadyAdded: false,
      } as DiscoveryResult;
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);

  // Mark already-added sites.
  const addedIds = new Set(listDiscoveredSites().map((s) => s.id));
  for (const r of results) r.alreadyAdded = addedIds.has(r.id);

  const summary: DiscoverySummary = {
    agent: AGENT_NAME,
    queries,
    enginesUsed: engineNames,
    country,
    countryCode,
    continent: CONTINENTS.find((c) => c.id === continent)?.name ?? continent,
    count: results.length,
  };

  return { results, summary };
}

/* ------------------------------ runtime discovered ----------------------------- */
/*
 * The user's "My discovered sites" list — sites Atlas found that the user added.
 * Persisted in localStorage. Adding routes to the live platform list (Normal
 * Mode) or adult site list (Adult Mode) so discovered sites become usable.
 */

export interface DiscoveredSite {
  id: string;
  name: string;
  url: string;
  mode: DiscoveryMode;
  category: string;
  country: string;
  countryCode: string;
  continent: ContinentId;
  description: string;
  addedAt: string;
}

const DISCOVERY_KEY = "omnvid.discovery.v1";

function readDiscovered(): DiscoveredSite[] {
  if (typeof window === "undefined") return [];
  // Until the app hydrates, return the SSR-safe default so the first
  // client render matches the server HTML (avoids hydration mismatches
  // from persisted localStorage data the server never sees).
  if (!isHydrated()) return [];
  try {
    const raw = window.localStorage.getItem(DISCOVERY_KEY);
    const parsed = raw ? (JSON.parse(raw) as DiscoveredSite[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeDiscovered(sites: DiscoveredSite[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DISCOVERY_KEY, JSON.stringify(sites));
}

/** Sites the user has added from Atlas's results. */
export function listDiscoveredSites(): DiscoveredSite[] {
  return readDiscovered().sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}

/** Adds a discovered site (idempotent on id) and wires it into the live list. */
export function addDiscoveredSite(result: DiscoveryResult): void {
  const sites = readDiscovered().filter((s) => s.id !== result.id);
  sites.push({
    id: result.id,
    name: result.name,
    url: result.url,
    mode: result.mode,
    category: result.category,
    country: result.country,
    countryCode: result.countryCode,
    continent: result.continent,
    description: result.description,
    addedAt: new Date().toISOString(),
  });
  writeDiscovered(sites);

  // Wire into the live list so the site is usable in the app.
  if (result.mode === "adult") {
    // Discovered adult sites are link-only entries in Adult Mode.
    addRuntimeAdultSite({
      id: result.id,
      name: result.name,
      url: result.url,
      categories: [result.category],
      kind: "link",
    });
  } else {
    // Discovered normal platforms are link-only, browsable entries.
    addRuntimePlatform({
      id: `disc_${result.id}`,
      name: result.name,
      url: result.url,
      icon: result.name.slice(0, 2).toUpperCase(),
      color: "#6366f1",
      country: result.country,
      region: regionForContinent(result.continent),
      category: [categoryForPlatform(result.category)],
      description: result.description,
      access: "link",
      accessNote: "Discovered by Atlas. Opens on the platform.",
    });
  }
}

/** Removes a discovered site from the list and the live integration. */
export function removeDiscoveredSite(id: string): void {
  const site = readDiscovered().find((s) => s.id === id);
  writeDiscovered(readDiscovered().filter((s) => s.id !== id));
  if (site) {
    if (site.mode === "adult") {
      removeRuntimeAdultSite(id);
    } else {
      // Normal platforms are stored with a "disc_" prefix on their id.
      removeRuntimePlatform(`disc_${id}`);
    }
  }
}

/* ----------------------------- small helpers ---------------------------------- */

function regionForContinent(continent: ContinentId): PlatformRegion {
  switch (continent) {
    case "asia": return "asia";
    case "europe": return "europe";
    case "north-america":
    case "south-america":
      return "americas";
    case "africa":
      return "middle-east";
    case "oceania":
      return "global";
    default:
      return "global";
  }
}

function categoryForPlatform(category: string): "long-form" | "short-form" | "live" {
  if (category === "live" || category === "live-cams") return "live";
  if (category === "short-form") return "short-form";
  return "long-form";
}
