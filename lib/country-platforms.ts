import { GLOBAL_CODE } from "@/lib/countries";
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
  IN: ["YouTube", "JioHotstar", "ZEE5", "SonyLIV", "MX Player", "Moj", "Josh", "ShareChat", "Chingari", "Roposo", "Stage", "Sun NXT", "Aha", "Hoichoi", "ManoramaMAX", "Addatimes"],
  PK: ["Tamasha", "Tapmad", "ARY ZAP", "BOL Network", "Begin Watch"],
  BD: ["Bongo", "Chorki", "Bioscope", "DeeptoPlay", "Toffee"],
  LK: ["LankaFlix", "Dialog ViU", "PEO TV"],
  NP: ["NetTV", "Cinemaghar", "Kantipur Max"],
  CN: ["Youku", "iQIYI", "Tencent Video", "Bilibili", "Douyin", "Kuaishou", "Xigua Video", "Mango TV", "Sohu Video", "PPTV", "AcFun", "Huya", "DouYu", "LeTV", "56.com", "Tudou"],
  JP: ["Niconico", "Abema", "U-NEXT", "DMM TV", "TVer", "Rakuten TV", "FC2 Video", "SHOWROOM", "OPENREC.tv"],
  KR: ["AfreecaTV", "Naver TV", "KakaoTV", "TVING", "Wavve", "Coupang Play", "WATCHA", "CHZZK"],
  ID: ["Vidio", "Viu Indonesia", "RCTI+", "Vision+", "Bigo Live", "MAXstream", "WeTV"],
  MY: ["Tonton", "Astro GO", "Sooka", "Dailymotion"],
  SG: ["meWATCH", "Viddsee"],
  TH: ["TrueID", "AIS PLAY", "MONOMAX", "Bugaboo.TV"],
  VN: ["FPT Play", "VieON", "Clip TV", "VTV Go", "Zing TV"],
  PH: ["iWant", "Cignal Play", "Vivamax", "TV5"],
  MM: ["Pyone Play", "Mahar"],
  KH: ["Sabay", "Sastra Film"],
  LA: ["LaoApp", "LaoTV"],
  KZ: ["BeeTV", "TV+", "Kino.kz"],
  UZ: ["Mediabay", "Allplay", "Kinopoisk Uzbekistan"],
  KG: ["O!", "MEGOGO"],
  TJ: ["TV Safina", "Somon TV"],
  IR: ["Aparat", "Namasha", "Filimo", "Namava", "Telewebion"],
  TR: ["Dailymotion", "BluTV", "Gain", "Exxen", "PuhuTV", "TRT İzle"],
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
  // Europe
  FR: ["Dailymotion", "Molotov", "myCANAL", "France.tv", "ARTE"],
  DE: ["Joyn", "Zattoo", "RTL+", "ARD Mediathek", "ZDF Mediathek", "MediathekView"],
  GB: ["BBC iPlayer", "ITVX", "Channel 4", "My5", "STV Player", "UKTV Play"],
  NL: ["NPO Start", "Videoland", "KIJK", "NLZIET"],
  BE: ["VRT MAX", "GoPlay", "RTL Play"],
  LU: ["RTL Play"],
  IE: ["RTÉ Player", "Virgin Media Play"],
  SE: ["SVT Play", "TV4 Play", "Viaplay"],
  NO: ["NRK TV", "TV 2 Play", "Viaplay"],
  DK: ["DR TV", "TV 2 Play", "Viaplay"],
  FI: ["Yle Areena", "MTV Katsomo", "Ruutu"],
  IS: ["RÚV", "Sjónvarp Símans"],
  IT: ["RaiPlay", "Mediaset Infinity", "NOW", "DAZN"],
  ES: ["RTVE Play", "Atresplayer", "Mitele", "Movistar Plus+", "Filmin"],
  PT: ["RTP Play", "OPTO", "TVI Player"],
  GR: ["ERTFLIX", "ANT1+", "Cosmote TV"],
  RU: ["Rutube", "VK Video", "OK Video", "Yandex Video", "Wink", "KION", "Premier", "Smotrim"],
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
  // Africa
  EG: ["Watch It", "Shahid", "Weyyak"],
  MA: ["2M", "SNRT Live", "Chouf TV"],
  DZ: ["ENTV", "Shahid"],
  TN: ["Watania Replay", "Nawaat"],
  LY: ["Libya Alahrar"],
  SD: ["Sudan TV"],
  NG: ["IrokoTV", "Showmax", "AfroLandTV", "DStv Stream", "IbakaTV", "Nollywood5"],
  GH: ["TV3 Ghana", "Joy Prime", "Adom TV"],
  SN: ["Marodi TV", "2STV"],
  CI: ["NCI", "RTI Play"],
  ML: ["ORTM"],
  BF: ["BF1 TV"],
  KE: ["Showmax", "ViUSasa", "Maisha Magic", "KBC Channel"],
  TZ: ["Azam TV", "DStv Stream"],
  UG: ["Pearl Magic", "NTV Uganda"],
  ET: ["Kana TV", "EBS TV"],
  RW: ["RBA"],
  CD: ["B-One TV", "RTNC"],
  CM: ["Canal 2 International", "CRTV"],
  ZA: ["Showmax", "DStv Stream", "SABC+", "eVOD", "Viu", "TelkomONE"],
  ZW: ["ZBC TV"],
  ZM: ["ZNBC"],
  AO: ["TPA"],
  NA: ["NBC Plus"],
  // North America
  US: ["YouTube", "Vimeo", "Dailymotion", "Twitch", "Rumble", "Kick", "Odysee", "PeerTube", "BitChute", "DTube", "Nebula", "Wistia", "Brightcove", "Facebook Watch", "Instagram Reels", "TikTok", "Netflix", "Hulu", "Disney+", "Amazon Prime Video", "Max", "Paramount+", "Peacock", "Tubi", "Pluto TV", "Roku Channel"],
  CA: ["Crave", "CBC Gem", "CTV", "Global TV", "Tubi", "StackTV", "Vimeo"],
  MX: ["Blim TV", "ViX", "Claro video", "Canela.TV"],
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
  // South America
  BR: ["Globoplay", "PlayPlus", "BandPlay", "Claro video", "Pluto TV", "Kwai", "TikTok"],
  AR: ["Flow", "CINE.AR Play", "Mitele"],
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
  AU: ["ABC iview", "SBS On Demand", "7plus", "9Now", "10 Play", "Stan", "Binge", "Kayo Sports", "Foxtel Now"],
  NZ: ["TVNZ+", "ThreeNow", "Sky Go", "Neon", "Māori+"],
  FJ: ["Fiji One", "FBC TV"],
  PG: ["EMTV", "NBC PNG"],
  WS: ["TV1 Samoa"],
  TO: ["Tonga Broadcasting Commission"],
  SB: ["Solomon Islands Broadcasting Corporation"],
  VU: ["VBTC"],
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

/** Platforms for a scope: the global API-backed platforms for WORLD, or a country's listed platforms. */
export function platformsForScope(code: string): ScopePlatform[] {
  if (code === GLOBAL_CODE) {
    return platforms
      .filter((platform) => platform.access === "api")
      .map((platform) => ({ name: platform.name, url: platform.url, access: "api", platform }));
  }
  return (COUNTRY_PLATFORM_NAMES[code] ?? []).map(resolvePlatform);
}

export function countryPlatformCount(code: string): number {
  return COUNTRY_PLATFORM_NAMES[code]?.length ?? 0;
}

export const ACCESS_LABEL: Readonly<Record<PlatformAccessKind, string>> = {
  api: "Live API",
  site: "Official site",
  search: "Find official site",
};
