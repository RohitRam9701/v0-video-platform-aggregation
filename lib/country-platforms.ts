import { GLOBAL_CODE, countriesInContinent, type ContinentId } from "@/lib/countries";
import { platforms, type Platform } from "@/lib/platforms";

/**
 * "api": the platform has a public API in this app, so it can be browsed in-app.
 * "site": a known platform that opens on its own website.
 * "search": not in the catalogue yet; opens a web search for its official site.
 */
export type PlatformAccessKind = "api" | "site" | "search";

export interface ScopePlatform {
  name: string;
  url: string;
  access: PlatformAccessKind;
  platform?: Platform;
}

/** Platform names per country (ISO code). Countries without an entry have no listed platforms. */
const COUNTRY_PLATFORM_NAMES: Readonly<Record<string, readonly string[]>> = {
  // Asia
  IN: ["YouTube", "Facebook Videos", "Facebook Reels", "Instagram Videos & Reels", "Pinterest Video", "Snapchat Spotlight", "NPTEL", "SWAYAM", "DIKSHA", "ePathshala", "CEC", "JioHotstar", "ZEE5", "SonyLIV", "Amazon Prime Video", "Moj", "Josh", "ShareChat", "Chingari", "Stage", "Sun NXT", "Aha", "Hoichoi", "ManoramaMAX", "Addatimes", "Chaupal"],
  PK: ["Tamasha", "Tapmad", "ARY ZAP", "BOL Network", "Begin Watch", "UrduFlix", "SeePrime"],
  BD: ["Bongo", "Chorki", "Bioscope", "DeeptoPlay", "Toffee", "Binge"],
  LK: ["LankaFlix", "Dialog ViU", "PEO TV"],
  NP: ["NetTV", "Cinemaghar", "Kantipur Max"],
  CN: ["Smart Education of China", "Youku", "iQIYI", "Tencent Video", "Bilibili", "Douyin", "Kuaishou", "Xigua Video", "Mango TV", "Sohu Video", "PPTV", "AcFun", "Huya", "DouYu", "LeTV", "56.com", "Migu Video"],
  JP: ["UTokyo OCW", "Niconico", "Abema", "U-NEXT", "DMM TV", "TVer", "Rakuten TV", "FC2 Video", "SHOWROOM", "OPENREC.tv"],
  KR: ["KOCW", "AfreecaTV", "Naver TV", "KakaoTV", "TVING", "Wavve", "Coupang Play", "CHZZK"],
  ID: ["Vidio", "Viu Indonesia", "RCTI+", "Vision+", "Bigo Live", "MAXstream", "WeTV", "Disney+ Hotstar"],
  MY: ["Tonton", "Astro GO", "Sooka", "Dailymotion"],
  SG: ["meWATCH", "Viddsee"],
  TH: ["TrueID", "AIS PLAY", "MONOMAX", "Bugaboo.TV"],
  VN: ["FPT Play", "VieON", "VTV Go"],
  PH: ["iWant", "Cignal Play", "Vivamax", "TV5"],
  MM: ["Pyone Play", "Mahar"],
  KH: ["Sabay", "Sastra Film"],
  LA: ["LaoTV"],
  KZ: ["BeeTV", "TV+", "Kino.kz"],
  UZ: ["Mediabay", "Allplay", "Kinopoisk Uzbekistan"],
  KG: ["O!", "MEGOGO"],
  TJ: ["TV Safina", "Somon TV"],
  IR: ["Aparat", "Namasha", "Filimo", "Namava", "Telewebion"],
  TR: ["Dailymotion", "BluTV", "Gain", "Exxen", "PuhuTV", "TRT İzle", "Tabii"],
  SA: ["Shahid", "STC TV", "Jawwy TV"],
  AE: ["StarzPlay", "OSN+", "Yango Play"],
  QA: ["beIN CONNECT", "TOD"],
  IL: ["NEXT TV", "yes+", "Cellcom TV"],
  LB: ["Shahid", "Anghami"],
  JO: ["Roya TV"],
  IQ: ["1001"],
  KW: ["Shahid", "OSN+"],
  BH: ["Shahid", "OSN+"],
  OM: ["Shahid", "OSN+"],
  AF: ["Tolo TV", "Ariana TV", "Afghanistan TV"],
  AM: ["Armenia TV", "Shant TV", "Kentron TV"],
  AZ: ["AzTV", "Ictimai TV", "Lider TV"],
  BT: ["YouTube", "BBS Bhutan"],
  BN: ["YouTube", "RTB Brunei"],
  CY: ["CyBC", "Sigma TV", "Omega TV"],
  GE: ["Imedi TV", "Rustavi 2", "Formula TV"],
  MV: ["TVM Maldives", "PSM Maldives", "YouTube"],
  MN: ["MNB", "TV9 Mongolia", "YouTube"],
  KP: ["Korean Central Television", "Uriminzokkiri"],
  PS: ["Palestine TV", "Al-Aqsa TV", "Al Jazeera"],
  SY: ["Syria TV", "Al-Ikhbariya Syria", "Ad Dounia TV"],
  TL: ["RTTL", "YouTube"],
  TM: ["Altyn Asyr", "Turkmen TV"],
  YE: ["Yemen TV", "Al-Saeeda TV"],
  // Europe
  FR: ["FUN-MOOC", "Dailymotion", "Molotov", "myCANAL", "France.tv", "ARTE", "TF1+", "M6+"],
  DE: ["openHPI", "Joyn", "Zattoo", "RTL+", "ARD Mediathek", "ZDF Mediathek", "MediathekView", "Waipu.TV"],
  GB: ["BBC iPlayer", "ITVX", "Channel 4", "My5", "STV Player", "UKTV Play", "Freely"],
  NL: ["NPO Start", "Videoland", "KIJK", "NLZIET", "Pathé Thuis"],
  BE: ["VRT MAX", "GoPlay", "RTL Play", "VTM Go"],
  LU: ["RTL Play"],
  IE: ["RTÉ Player", "Virgin Media Play"],
  SE: ["SVT Play", "TV4 Play", "Viaplay"],
  NO: ["NRK TV", "TV 2 Play", "Viaplay"],
  DK: ["DR TV", "TV 2 Play", "Viaplay"],
  FI: ["Yle Areena", "MTV Katsomo", "Ruutu"],
  IS: ["RÚV", "Sjónvarp Símans"],
  IT: ["RaiPlay", "Mediaset Infinity", "NOW", "DAZN"],
  ES: ["UNED Abierta", "RTVE Play", "Atresplayer", "Mitele", "Movistar Plus+", "Filmin"],
  PT: ["RTP Play", "OPTO", "TVI Player"],
  GR: ["ERTFLIX", "ANT1+", "Cosmote TV"],
  RU: ["Rutube", "VK Video", "OK Video", "Yandex Video", "Wink", "KION", "Premier", "Smotrim", "IVI", "Okko"],
  UA: ["MEGOGO", "Kyivstar TV", "Sweet.tv"],
  PL: ["TVP VOD", "Player.pl", "Polsat Box Go"],
  CZ: ["Voyo", "iVysílání", "Prima+"],
  SK: ["Voyo", "JOJ Play"],
  RO: ["VOYO", "AntenaPLAY", "Digi Online"],
  BG: ["Videoclip.bg", "VBox7", "Neterra.TV"],
  RS: ["RTS Planeta", "EON TV"],
  HR: ["HRTi", "MAXtv"],
  HU: ["Médiaklikk", "RTL+"],
  BY: ["Voka"],
  MD: ["TV8"],
  AL: ["RTSH", "Top Channel", "Klan TV"],
  AD: ["RTVA", "YouTube"],
  AT: ["ORF TVthek", "ServusTV", "ATV", "Puls 4"],
  BA: ["BHRT", "FTV Play"],
  EE: ["ERR Video", "TV3 Play", "Elisa Filmid"],
  VA: ["Vatican News", "YouTube"],
  LV: ["LTV Replay", "TV3 Play"],
  LI: ["1FLTV", "YouTube"],
  LT: ["LRT Open", "TV3 Play"],
  MT: ["TVM Malta", "PBS Malta"],
  MC: ["TMC", "YouTube"],
  ME: ["RTCG Play", "Vijesti TV"],
  MK: ["MRT Play", "Kanal 5", "Sitel"],
  SM: ["San Marino RTV", "YouTube"],
  SI: ["RTV SLO Video", "POP TV", "Planet TV"],
  CH: ["SRF Play", "RTS Play", "RSI Play", "Play Suisse"],
  // Africa
  EG: ["Watch It", "Shahid", "Weyyak"],
  MA: ["2M", "SNRT Live", "Chouf TV"],
  DZ: ["ENTV", "Shahid"],
  TN: ["Watania Replay", "Nawaat"],
  LY: ["Libya Alahrar"],
  SD: ["Sudan TV"],
  NG: ["uLesson", "Inspire", "AfroLandTV", "DStv Stream", "IbakaTV", "Nollywood5", "EbonyLife ON Plus", "Kava", "Circuits"],
  GH: ["TV3 Ghana", "Joy Prime", "Adom TV"],
  SN: ["Marodi TV", "2STV"],
  CI: ["NCI", "RTI Play"],
  ML: ["ORTM"],
  BF: ["BF1 TV"],
  KE: ["ViUSasa", "Maisha Magic", "KBC Channel", "DStv Stream"],
  TZ: ["Azam TV", "DStv Stream"],
  UG: ["Pearl Magic", "NTV Uganda", "DStv Stream"],
  ET: ["Kana TV", "EBS TV", "DStv Stream"],
  RW: ["RBA"],
  CD: ["B-One TV", "RTNC"],
  CM: ["Canal 2 International", "CRTV"],
  ZA: ["Hello Tutor", "DStv Stream", "SABC+", "eVOD", "Viu", "TelkomONE", "MTN One TV"],
  ZW: ["ZBC TV"],
  ZM: ["ZNBC", "MTN One TV"],
  AO: ["TPA"],
  NA: ["NBC Plus"],
  BJ: ["ORTB", "Canal 3 Bénin"],
  BW: ["BTV", "Mascom TV"],
  BI: ["RTNB", "YouTube"],
  CV: ["RTC Cabo Verde", "YouTube"],
  CF: ["RTCA", "YouTube"],
  TD: ["Télé Tchad", "YouTube"],
  KM: ["ORTC", "YouTube"],
  CG: ["Télé Congo", "YouTube"],
  DJ: ["RTD", "YouTube"],
  GQ: ["TVGE", "YouTube"],
  ER: ["EriTV", "YouTube"],
  SZ: ["SNBC", "YouTube"],
  GA: ["Gabon 1ère", "YouTube"],
  GM: ["GRTS", "YouTube"],
  GN: ["RTG Guinée", "YouTube"],
  GW: ["RTGB", "YouTube"],
  LS: ["LTV", "YouTube"],
  LR: ["Liberia TV", "YouTube"],
  MG: ["RNM", "YouTube"],
  MW: ["Zodiak TV", "MBC"],
  MR: ["Al Mauritania TV", "YouTube"],
  MU: ["MBC Mauritius", "YouTube"],
  MZ: ["TVM", "STV", "YouTube"],
  NE: ["ORTN", "YouTube"],
  ST: ["TVS São Tomé", "YouTube"],
  SC: ["SBC TV", "YouTube"],
  SL: ["SLBC", "YouTube"],
  SO: ["SNTV", "Universal TV", "YouTube"],
  SS: ["SSBC", "YouTube"],
  TG: ["TVT Togo", "YouTube"],
  // North America
  US: ["YouTube", "Facebook Videos", "Facebook Reels", "Instagram Videos & Reels", "Pinterest Video", "Snapchat Spotlight", "Vimeo", "Dailymotion", "Twitch", "Rumble", "Kick", "Odysee", "PeerTube", "BitChute", "DTube", "Nebula", "Wistia", "Brightcove", "TikTok", "Netflix", "Hulu", "Disney+", "Amazon Prime Video", "Max", "Paramount+", "Peacock", "Tubi", "Pluto TV", "Roku Channel"],
  CA: ["Crave", "CBC Gem", "STACKTV", "Tubi", "Vimeo"],
  MX: ["ViX", "Claro video", "Canela.TV", "Mercado Play"],
  GT: ["Guatevisión"],
  CR: ["Teletica", "TDMAX"],
  PA: ["TVN Pass"],
  SV: ["TCS Go"],
  HN: ["Televicentro"],
  NI: ["Canal 10"],
  CU: ["Picta", "Cubavisión"],
  DO: ["Acento TV", "Color Visión"],
  JM: ["TVJ", "CVM TV"],
  TT: ["TTT", "Caribbean Communications Network"],
  HT: ["Télévision Nationale d'Haïti"],
  AG: ["ABS TV", "YouTube"],
  BS: ["ZNS Bahamas", "YouTube"],
  BB: ["CBC TV Barbados", "YouTube"],
  BZ: ["Channel 5 Belize", "Love TV"],
  DM: ["DBS Dominica", "YouTube"],
  GD: ["GBN", "YouTube"],
  KN: ["ZIZ TV", "YouTube"],
  LC: ["NBC Saint Lucia", "YouTube"],
  VC: ["SVG TV", "YouTube"],
  // South America
  BR: ["e-Aulas USP", "Globoplay", "PlayPlus", "BandPlay", "+SBT", "Claro video", "Pluto TV", "Kwai", "TikTok"],
  AR: ["Flow", "CINE.AR Play", "Mercado Play"],
  CO: ["RTVCPlay", "Caracol Play", "RCN Play"],
  CL: ["TVN Play", "Zapping", "Mundo GO"],
  PE: ["Movistar TV App", "Latina Play", "América TVGO"],
  VE: ["Venevisión Play", "SimpleTV"],
  EC: ["Ecuavisa Play", "Teleamazonas"],
  UY: ["Antel TV", "Canal 10"],
  PY: ["Tigo Sports", "SNT"],
  BO: ["Bolivia TV", "Red Uno"],
  GY: ["NCN"],
  SR: ["STVS"],
  // Oceania
  AU: ["ClickView", "FreeSchool", "ABC iview", "SBS On Demand", "7plus", "9Now", "10", "Stan", "Binge", "Kayo Sports", "Foxtel Now", "Paramount+"],
  NZ: ["ETV", "TVNZ+", "ThreeNow", "Sky Go", "Neon", "Māori+", "HBO Max"],
  FJ: ["Fiji One", "FBC TV"],
  PG: ["EMTV", "NBC PNG"],
  WS: ["TV1 Samoa"],
  TO: ["Tonga Broadcasting Commission"],
  SB: ["Solomon Islands Broadcasting Corporation"],
  VU: ["VBTC"],
  KI: ["TVK", "YouTube"],
  MH: ["V7 TV", "YouTube"],
  FM: ["FSM Broadcasting", "YouTube"],
  NR: ["Nauru TV", "YouTube"],
  PW: ["PBS Palau", "YouTube"],
  TV: ["Tuvalu Broadcasting", "YouTube"],
};

const catalogueByName = new Map(platforms.map((platform) => [platform.name.toLowerCase(), platform] as const));

function searchUrl(name: string): string {
  return `https://duckduckgo.com/?q=${encodeURIComponent(`${name} official site`)}`;
}

function resolvePlatform(name: string): ScopePlatform {
  const platform = catalogueByName.get(name.toLowerCase());
  if (!platform) return { name, url: searchUrl(name), access: "search" };
  return {
    name,
    url: platform.url,
    access: platform.access === "api" ? "api" : "site",
    platform,
  };
}

/** Platforms for a scope: all catalogue platforms for WORLD, or a country's listed platforms. */
export function platformsForScope(code: string): ScopePlatform[] {
  if (code === GLOBAL_CODE) {
    return platforms
      .filter((platform) => platform.region === "global" && platform.id !== "prism")
      .map((platform) => ({ name: platform.name, url: platform.url, access: platform.access === "api" ? "api" : "site", platform }));
  }
  return (COUNTRY_PLATFORM_NAMES[code] ?? []).map(resolvePlatform);
}

/** Aggregate and de-duplicate every listed platform across a continent. */
export function platformsForContinent(id: ContinentId): ScopePlatform[] {
  const unique = new Map<string, ScopePlatform>();
  for (const country of countriesInContinent(id)) {
    for (const entry of platformsForScope(country.code)) {
      const key = entry.platform?.id ?? entry.name.trim().toLowerCase();
      if (!unique.has(key)) unique.set(key, entry);
    }
  }
  return [...unique.values()];
}

export function countryPlatformCount(code: string): number {
  return COUNTRY_PLATFORM_NAMES[code]?.length ?? 0;
}

export const ACCESS_LABEL: Readonly<Record<PlatformAccessKind, string>> = {
  api: "Live API",
  site: "Official site",
  search: "Find official site",
};

/** A platform entry ready to be shown as a selectable chip in the Browse feed. */
export interface SelectablePlatform {
  id: string;
  name: string;
  url: string;
  access: PlatformAccessKind;
  color: string;
}

/**
 * Platforms for a scope as selectable entries, for the Browse feed's
 * "Platforms selected" strip. Catalogue platforms keep their brand color;
 * country platforms listed only by name get a neutral color.
 */
export function selectablePlatformsForScope(code: string): SelectablePlatform[] {
  return platformsForScope(code).map((entry) => ({
    id: entry.platform?.id ?? `scope-${entry.name}`,
    name: entry.name,
    url: entry.url,
    access: entry.access,
    color: entry.platform?.color ?? "#64748b",
  }));
}
