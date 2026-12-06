/**
 * Country/region definitions used to localise feeds.
 * Client-safe: contains only data, no server code.
 */

export interface Region {
  /** ISO 3166-1 alpha-2 code, upper case */
  code: string;
  name: string;
  flag: string;
  /** Preferred content languages (ISO 639-1), most important first */
  langs: string[];
  /** Languages used to filter live streams (Twitch). Falls back to `langs`. */
  liveLangs?: string[];
  /** Language names used by Internet Archive's `language` field */
  archiveLangs?: string[];
}

export const DEFAULT_REGION_CODE = "IN";

export const REGIONS: Region[] = [
  {
    code: "IN",
    name: "India",
    flag: "🇮🇳",
    langs: ["hi", "en"],
    liveLangs: ["hi", "ta", "te", "bn", "mr", "kn", "gu", "pa", "ml"],
    archiveLangs: ["Hindi", "hin", "Tamil", "Bengali", "Urdu", "Punjabi"],
  },
  { code: "US", name: "United States", flag: "🇺🇸", langs: ["en"], archiveLangs: ["English", "eng"] },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧", langs: ["en"], archiveLangs: ["English", "eng"] },
  { code: "CA", name: "Canada", flag: "🇨🇦", langs: ["en", "fr"], archiveLangs: ["English", "French"] },
  { code: "AU", name: "Australia", flag: "🇦🇺", langs: ["en"], archiveLangs: ["English", "eng"] },
  { code: "PK", name: "Pakistan", flag: "🇵🇰", langs: ["ur", "en"], liveLangs: ["ur", "en"], archiveLangs: ["Urdu", "English"] },
  { code: "BD", name: "Bangladesh", flag: "🇧🇩", langs: ["bn", "en"], liveLangs: ["bn", "en"], archiveLangs: ["Bengali"] },
  { code: "NP", name: "Nepal", flag: "🇳🇵", langs: ["ne", "en"], liveLangs: ["ne", "en"], archiveLangs: ["Nepali"] },
  { code: "LK", name: "Sri Lanka", flag: "🇱🇰", langs: ["si", "ta", "en"], liveLangs: ["si", "ta", "en"], archiveLangs: ["Sinhala", "Tamil"] },
  { code: "AE", name: "United Arab Emirates", flag: "🇦🇪", langs: ["ar", "en"], archiveLangs: ["Arabic"] },
  { code: "SA", name: "Saudi Arabia", flag: "🇸🇦", langs: ["ar"], archiveLangs: ["Arabic"] },
  { code: "EG", name: "Egypt", flag: "🇪🇬", langs: ["ar"], archiveLangs: ["Arabic"] },
  { code: "TR", name: "Türkiye", flag: "🇹🇷", langs: ["tr"], archiveLangs: ["Turkish"] },
  { code: "DE", name: "Germany", flag: "🇩🇪", langs: ["de"], archiveLangs: ["German"] },
  { code: "FR", name: "France", flag: "🇫🇷", langs: ["fr"], archiveLangs: ["French"] },
  { code: "ES", name: "Spain", flag: "🇪🇸", langs: ["es"], archiveLangs: ["Spanish"] },
  { code: "IT", name: "Italy", flag: "🇮🇹", langs: ["it"], archiveLangs: ["Italian"] },
  { code: "RU", name: "Russia", flag: "🇷🇺", langs: ["ru"], archiveLangs: ["Russian"] },
  { code: "BR", name: "Brazil", flag: "🇧🇷", langs: ["pt"], archiveLangs: ["Portuguese"] },
  { code: "MX", name: "Mexico", flag: "🇲🇽", langs: ["es"], archiveLangs: ["Spanish"] },
  { code: "JP", name: "Japan", flag: "🇯🇵", langs: ["ja"], archiveLangs: ["Japanese"] },
  { code: "KR", name: "South Korea", flag: "🇰🇷", langs: ["ko"], archiveLangs: ["Korean"] },
  { code: "ID", name: "Indonesia", flag: "🇮🇩", langs: ["id"], archiveLangs: ["Indonesian"] },
  { code: "PH", name: "Philippines", flag: "🇵🇭", langs: ["en", "tl"], archiveLangs: ["English"] },
  { code: "TH", name: "Thailand", flag: "🇹🇭", langs: ["th"], archiveLangs: ["Thai"] },
  { code: "VN", name: "Vietnam", flag: "🇻🇳", langs: ["vi"], archiveLangs: ["Vietnamese"] },
  { code: "NG", name: "Nigeria", flag: "🇳🇬", langs: ["en"], archiveLangs: ["English"] },
  { code: "ZA", name: "South Africa", flag: "🇿🇦", langs: ["en"], archiveLangs: ["English"] },
];

export function getRegion(code: string | null | undefined): Region | undefined {
  if (!code) return undefined;
  const upper = code.toUpperCase();
  return REGIONS.find((r) => r.code === upper);
}

export function regionOrDefault(code: string | null | undefined): Region {
  return getRegion(code) ?? (getRegion(DEFAULT_REGION_CODE) as Region);
}

export const REGION_COOKIE = "omnivid_region";
