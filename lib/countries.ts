export type ContinentId =
  | "asia"
  | "africa"
  | "europe"
  | "north-america"
  | "south-america"
  | "oceania"
  | "antarctica";

export interface Continent {
  id: ContinentId;
  name: string;
}

export const CONTINENTS: readonly Continent[] = [
  { id: "asia", name: "Asia" },
  { id: "africa", name: "Africa" },
  { id: "europe", name: "Europe" },
  { id: "north-america", name: "North America" },
  { id: "south-america", name: "South America" },
  { id: "oceania", name: "Oceania" },
  { id: "antarctica", name: "Antarctica" },
];

/** ISO 3166-1 alpha-2 code, or GLOBAL_CODE for the worldwide scope. */
export type CountryCode = string;

export const GLOBAL_CODE = "WORLD";
export const DEFAULT_COUNTRY: CountryCode = GLOBAL_CODE;

export interface CountryConfig {
  code: CountryCode;
  name: string;
  continent: ContinentId | null;
  /** Plain place name, used where a platform searches by keyword. */
  keyword: string;
  /** ISO 639-1 languages for language-filtered feeds. */
  languages: readonly string[];
  /** Subreddits whose video posts make up the Reddit feed. */
  redditSubs: readonly string[];
  /** Internet Archive language names used for regional films. */
  archiveLanguages: readonly string[];
}

const LANGUAGE_FILTERS: Readonly<Record<string, readonly string[]>> = {
  IN: ["hi", "en"],
  JP: ["ja"],
  KR: ["ko"],
  BR: ["pt"],
  FR: ["fr"],
  DE: ["de"],
  ES: ["es"],
  MX: ["es"],
};

const REDDIT_SUBS: Readonly<Record<string, readonly string[]>> = {
  IN: ["india", "bollywood", "IndiaSpeaks"],
  GB: ["unitedkingdom", "videos"],
  JP: ["japan", "videos"],
  KR: ["korea", "videos"],
  BR: ["brasil", "videos"],
};

const ARCHIVE_LANGUAGES: Readonly<Record<string, readonly string[]>> = {
  IN: ["hindi", "tamil", "telugu", "bengali"],
};

type CountryRow = readonly [code: string, name: string, continent: ContinentId];

/** 195 countries: 193 UN member states plus Vatican City and Palestine. */
const COUNTRY_ROWS: readonly CountryRow[] = [
  // Asia
  ["AF", "Afghanistan", "asia"], ["AM", "Armenia", "asia"], ["AZ", "Azerbaijan", "asia"],
  ["BH", "Bahrain", "asia"], ["BD", "Bangladesh", "asia"], ["BT", "Bhutan", "asia"],
  ["BN", "Brunei", "asia"], ["KH", "Cambodia", "asia"], ["CN", "China", "asia"],
  ["CY", "Cyprus", "asia"], ["GE", "Georgia", "asia"], ["IN", "India", "asia"],
  ["ID", "Indonesia", "asia"], ["IR", "Iran", "asia"], ["IQ", "Iraq", "asia"],
  ["IL", "Israel", "asia"], ["JP", "Japan", "asia"], ["JO", "Jordan", "asia"],
  ["KZ", "Kazakhstan", "asia"], ["KW", "Kuwait", "asia"], ["KG", "Kyrgyzstan", "asia"],
  ["LA", "Laos", "asia"], ["LB", "Lebanon", "asia"], ["MY", "Malaysia", "asia"],
  ["MV", "Maldives", "asia"], ["MN", "Mongolia", "asia"], ["MM", "Myanmar", "asia"],
  ["NP", "Nepal", "asia"], ["KP", "North Korea", "asia"], ["OM", "Oman", "asia"],
  ["PK", "Pakistan", "asia"], ["PS", "Palestine", "asia"], ["PH", "Philippines", "asia"],
  ["QA", "Qatar", "asia"], ["SA", "Saudi Arabia", "asia"], ["SG", "Singapore", "asia"],
  ["KR", "South Korea", "asia"], ["LK", "Sri Lanka", "asia"], ["SY", "Syria", "asia"],
  ["TJ", "Tajikistan", "asia"], ["TH", "Thailand", "asia"], ["TL", "Timor-Leste", "asia"],
  ["TR", "Turkey", "asia"], ["TM", "Turkmenistan", "asia"], ["AE", "United Arab Emirates", "asia"],
  ["UZ", "Uzbekistan", "asia"], ["VN", "Vietnam", "asia"], ["YE", "Yemen", "asia"],
  // Africa
  ["DZ", "Algeria", "africa"], ["AO", "Angola", "africa"], ["BJ", "Benin", "africa"],
  ["BW", "Botswana", "africa"], ["BF", "Burkina Faso", "africa"], ["BI", "Burundi", "africa"],
  ["CV", "Cabo Verde", "africa"], ["CM", "Cameroon", "africa"], ["CF", "Central African Republic", "africa"],
  ["TD", "Chad", "africa"], ["KM", "Comoros", "africa"], ["CD", "Democratic Republic of the Congo", "africa"],
  ["CG", "Republic of the Congo", "africa"], ["CI", "Côte d'Ivoire", "africa"], ["DJ", "Djibouti", "africa"],
  ["EG", "Egypt", "africa"], ["GQ", "Equatorial Guinea", "africa"], ["ER", "Eritrea", "africa"],
  ["SZ", "Eswatini", "africa"], ["ET", "Ethiopia", "africa"], ["GA", "Gabon", "africa"],
  ["GM", "Gambia", "africa"], ["GH", "Ghana", "africa"], ["GN", "Guinea", "africa"],
  ["GW", "Guinea-Bissau", "africa"], ["KE", "Kenya", "africa"], ["LS", "Lesotho", "africa"],
  ["LR", "Liberia", "africa"], ["LY", "Libya", "africa"], ["MG", "Madagascar", "africa"],
  ["MW", "Malawi", "africa"], ["ML", "Mali", "africa"], ["MR", "Mauritania", "africa"],
  ["MU", "Mauritius", "africa"], ["MA", "Morocco", "africa"], ["MZ", "Mozambique", "africa"],
  ["NA", "Namibia", "africa"], ["NE", "Niger", "africa"], ["NG", "Nigeria", "africa"],
  ["RW", "Rwanda", "africa"], ["ST", "Sao Tome and Principe", "africa"], ["SN", "Senegal", "africa"],
  ["SC", "Seychelles", "africa"], ["SL", "Sierra Leone", "africa"], ["SO", "Somalia", "africa"],
  ["ZA", "South Africa", "africa"], ["SS", "South Sudan", "africa"], ["SD", "Sudan", "africa"],
  ["TZ", "Tanzania", "africa"], ["TG", "Togo", "africa"], ["TN", "Tunisia", "africa"],
  ["UG", "Uganda", "africa"], ["ZM", "Zambia", "africa"], ["ZW", "Zimbabwe", "africa"],
  // Europe
  ["AL", "Albania", "europe"], ["AD", "Andorra", "europe"], ["AT", "Austria", "europe"],
  ["BY", "Belarus", "europe"], ["BE", "Belgium", "europe"], ["BA", "Bosnia and Herzegovina", "europe"],
  ["BG", "Bulgaria", "europe"], ["HR", "Croatia", "europe"], ["CZ", "Czechia", "europe"],
  ["DK", "Denmark", "europe"], ["EE", "Estonia", "europe"], ["FI", "Finland", "europe"],
  ["FR", "France", "europe"], ["DE", "Germany", "europe"], ["GR", "Greece", "europe"],
  ["VA", "Holy See (Vatican City)", "europe"], ["HU", "Hungary", "europe"], ["IS", "Iceland", "europe"],
  ["IE", "Ireland", "europe"], ["IT", "Italy", "europe"], ["LV", "Latvia", "europe"],
  ["LI", "Liechtenstein", "europe"], ["LT", "Lithuania", "europe"], ["LU", "Luxembourg", "europe"],
  ["MT", "Malta", "europe"], ["MD", "Moldova", "europe"], ["MC", "Monaco", "europe"],
  ["ME", "Montenegro", "europe"], ["NL", "Netherlands", "europe"], ["MK", "North Macedonia", "europe"],
  ["NO", "Norway", "europe"], ["PL", "Poland", "europe"], ["PT", "Portugal", "europe"],
  ["RO", "Romania", "europe"], ["RU", "Russia", "europe"], ["SM", "San Marino", "europe"],
  ["RS", "Serbia", "europe"], ["SK", "Slovakia", "europe"], ["SI", "Slovenia", "europe"],
  ["ES", "Spain", "europe"], ["SE", "Sweden", "europe"], ["CH", "Switzerland", "europe"],
  ["UA", "Ukraine", "europe"], ["GB", "United Kingdom", "europe"],
  // North America
  ["AG", "Antigua and Barbuda", "north-america"], ["BS", "Bahamas", "north-america"], ["BB", "Barbados", "north-america"],
  ["BZ", "Belize", "north-america"], ["CA", "Canada", "north-america"], ["CR", "Costa Rica", "north-america"],
  ["CU", "Cuba", "north-america"], ["DM", "Dominica", "north-america"], ["DO", "Dominican Republic", "north-america"],
  ["SV", "El Salvador", "north-america"], ["GD", "Grenada", "north-america"], ["GT", "Guatemala", "north-america"],
  ["HT", "Haiti", "north-america"], ["HN", "Honduras", "north-america"], ["JM", "Jamaica", "north-america"],
  ["MX", "Mexico", "north-america"], ["NI", "Nicaragua", "north-america"], ["PA", "Panama", "north-america"],
  ["KN", "Saint Kitts and Nevis", "north-america"], ["LC", "Saint Lucia", "north-america"],
  ["VC", "Saint Vincent and the Grenadines", "north-america"], ["TT", "Trinidad and Tobago", "north-america"],
  ["US", "United States", "north-america"],
  // South America
  ["AR", "Argentina", "south-america"], ["BO", "Bolivia", "south-america"], ["BR", "Brazil", "south-america"],
  ["CL", "Chile", "south-america"], ["CO", "Colombia", "south-america"], ["EC", "Ecuador", "south-america"],
  ["GY", "Guyana", "south-america"], ["PY", "Paraguay", "south-america"], ["PE", "Peru", "south-america"],
  ["SR", "Suriname", "south-america"], ["UY", "Uruguay", "south-america"], ["VE", "Venezuela", "south-america"],
  // Oceania
  ["AU", "Australia", "oceania"], ["FJ", "Fiji", "oceania"], ["KI", "Kiribati", "oceania"],
  ["MH", "Marshall Islands", "oceania"], ["FM", "Micronesia", "oceania"], ["NR", "Nauru", "oceania"],
  ["NZ", "New Zealand", "oceania"], ["PW", "Palau", "oceania"], ["PG", "Papua New Guinea", "oceania"],
  ["WS", "Samoa", "oceania"], ["SB", "Solomon Islands", "oceania"], ["TO", "Tonga", "oceania"],
  ["TV", "Tuvalu", "oceania"], ["VU", "Vanuatu", "oceania"],
];

function toConfig([code, name, continent]: CountryRow): CountryConfig {
  return {
    code,
    name,
    continent,
    keyword: name,
    languages: LANGUAGE_FILTERS[code] ?? [],
    redditSubs: REDDIT_SUBS[code] ?? ["videos"],
    archiveLanguages: ARCHIVE_LANGUAGES[code] ?? [],
  };
}

const GLOBAL: CountryConfig = {
  code: GLOBAL_CODE,
  name: "Global",
  continent: null,
  keyword: "",
  languages: [],
  redditSubs: ["videos"],
  archiveLanguages: [],
};

export const COUNTRIES: readonly CountryConfig[] = COUNTRY_ROWS.map(toConfig);

const BY_CODE = new Map<string, CountryConfig>([GLOBAL, ...COUNTRIES].map((country) => [country.code, country]));

export function getCountry(code: string | null | undefined): CountryConfig {
  const found = code ? BY_CODE.get(code) : undefined;
  return found ?? GLOBAL;
}

export function isCountryCode(value: string): boolean {
  return BY_CODE.has(value);
}

export function countriesInContinent(id: ContinentId): readonly CountryConfig[] {
  return COUNTRIES.filter((country) => country.continent === id);
}
