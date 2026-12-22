import { isHydrated } from "@/lib/hydration";
export type PlatformCategory = "all" | "long-form" | "short-form" | "live";
export type PlatformRegion = "india" | "global" | "asia" | "americas" | "europe" | "africa" | "oceania" | "middle-east";
/**
 * "api": feeds, search and playback come from the platform's public API.
 * "link": the platform exposes no discovery API to third-party apps, so it opens on its own site.
 */
export type PlatformAccess = "api" | "link";
export type PlatformType = "creator" | "ott" | "tv" | "education" | "animation";
export type PlatformTvSubtype = "channels-networks" | "iptv";

export interface Platform {
  id: string;
  name: string;
  url: string;
  icon: string;
  color: string;
  country: string;
  region: PlatformRegion;
  category: Exclude<PlatformCategory, "all">[];
  description: string;
  access: PlatformAccess;
  accessNote: string;
  type?: PlatformType;
  tvSubtype?: PlatformTvSubtype;
}

type PlatformDetails = Omit<Platform, "access" | "accessNote">;

const LINK_NOTE = "No public discovery API for third-party apps. Opens on the platform.";

function apiPlatform(details: PlatformDetails, accessNote: string): Platform {
  return { ...details, access: "api", accessNote };
}

function linkPlatform(details: PlatformDetails): Platform {
  return { ...details, access: "link", accessNote: LINK_NOTE };
}

const OTT_PLATFORM_NAMES = new Set([
  "amazon prime video", "netflix", "hulu", "disney+", "max", "paramount+", "peacock", "tubi", "pluto tv", "roku channel",
  "jiohotstar", "zee5", "sonyliv", "nebula", "iqiyi", "tencent video", "youku", "vidio", "shahid",
  "globoplay", "joyn", "rtl+", "itvx", "bbc iplayer", "mycanal", "molotov", "tver", "u-next", "dmm tv", "abema",
  "tving", "wavve", "coupang play", "sooka", "astro go", "me watch", "trueid", "viu", "we tv", "stan", "binge",
  "kayo sports", "foxtel now", "tvnz+", "neon", "sbs on demand", "7plus", "9now", "10 play", "canela.tv", "vix",
  "crave", "stacktv", "osn+", "starzplay", "tod", "bein connect", "maxstream", "vision+", "rcti+", "filmin",
  "rtve play", "atresplayer", "mitele", "movistar plus+", "rtp play", "ertflix", "cosmote tv", "megogo", "wink",
  "kion", "ivi", "okko", "sweet.tv", "tonton", "ais play", "monomax", "fpt play", "vieon", "vtv go", "iwant",
  "cignal play", "vivamax", "mango tv", "sohu video", "pptv", "migu video", "puhu tv", "tabii", "gain", "exxen",
  "watch it", "weyyak", "dstv stream", "evod", "telkomone",
  "chaupal", "stage", "sun nxt", "aha", "hoichoi", "manoramamax", "addatimes",
  "tamasha", "tapmad", "begin watch", "urduflix", "seeprime", "bongo", "chorki",
  "bioscope", "deeptoplay", "toffee", "lankaflix", "dialog viu", "cinemaghar",
  "kantipur max", "mango tv", "sohu video", "pptv", "migu video", "disney+ hotstar",
  "wetv", "pyone play", "mahar", "sastra film", "kinopoisk uzbekistan", "mediabay",
  "allplay", "filimo", "namava", "telewebion", "blutv", "puhutv", "trt izle",
  "yango play", "stc tv", "jawwy tv", "next tv", "yes+", "cellcom tv", "molotov",
  "tf1+", "m6+", "zattoo", "npo start", "videoland", "kijk", "nlziet", "pathé thuis",
  "vrt max", "rtl play", "vtm go", "rté player", "virgin media play", "svt play",
  "viaplay", "yle areena", "ruutu", "rùv", "sjónvarp símans", "raiplay",
  "mediaset infinity", "now", "dazn", "opto", "ant1+", "smotrim", "tvp vod",
  "player.pl", "polsat box go", "voyo", "ivysílání", "prima+", "joj play",
  "antenaplay", "digi online", "rts planeta", "eon tv", "hrti", "médiaklikk",
  "afrolandtv", "ibakatv", "nollywood5", "ebonylife on plus", "viusasa",
  "maisha magic", "cbc gem", "claro video", "mercado play", "tdmax", "tcs go",
  "teletica", "picta", "tigo sports", "rtvcplay", "caracol play", "rcn play",
  "zapping", "mundo go", "movistar tv app", "latina play", "américa tvgo",
  "venevisión play", "simpletv", "ecuavisa play", "antel tv", "sbs on demand",
  "sky go", "threenow", "māori+", "hbo max"
]);
const TV_PLATFORM_NAMES = new Set([
  "bbc", "bbc news", "itv", "channel 4", "my5", "freely", "ard mediathek", "zdf mediathek", "servustv", "atv",
  "puls 4", "goplay", "tv5", "tvm", "sabc+", "nbc plus", "bbs bhutan", "rtb brunei", "cybc", "sigma tv",
  "omega tv", "aztv", "ictimai tv", "lider tv", "tv safina", "korean central television", "palestine tv", "syria tv",
  "yemen tv", "al-saeeda tv", "tolo tv", "ariana tv", "afghanistan tv", "tvge", "eritv", "grts", "liberia tv",
  "tvm maldives", "psm maldives", "mnb", "tv9 mongolia", "rttl", "altyn asyr", "turkmen tv", "ortm", "bf1 tv",
  "nci", "rti play", "kbc channel", "pearl magic", "ntv uganda", "kana tv", "ebs tv", "rba", "crtv", "zbc tv",
  "znbc", "tpa", "ortb", "canal 3 benin", "btv", "rtc cabo verde", "rtca", "tele tchad", "ortc", "tele congo",
  "rtd", "gabon 1ere", "rtgb", "ltv", "tvj", "cvm tv", "ttt", "zns bahamas", "cbc tv barbados", "channel 5 belize",
  "dbs", "gbn", "ziz tv", "nbc saint lucia", "svg tv", "caribbean communications network",
  "tonga broadcasting commission", "solomon islands broadcasting corporation", "vbtc", "tvk", "v7 tv",
  "fsm broadcasting", "nauru tv", "pbs palau", "tuvalu broadcasting",
  "bol network", "peo tv", "nettv", "bugaboo.tv", "tv5", "laotv", "beetv",
  "tv+", "somon tv", "rustavi 2", "uriminzokkiri", "al jazeera", "al-ikhbariya syria",
  "ad dounia tv", "france.tv", "arte", "waipu.tv", "channel 4", "stv player",
  "uktv play", "tv4 play", "nrk tv", "tv 2 play", "dr tv", "mtv katsomo",
  "tvi player", "neterra.tv", "kyivstar tv", "tv3 ghana", "joy prime", "adom tv",
  "marodi tv", "2stv", "rti play", "ortm", "bf1 tv", "kbc channel", "azam tv",
  "pearl magic", "ntv uganda", "kana tv", "ebs tv", "rba", "b-one tv", "crtv",
  "sabc+", "mtn one tv", "zbc tv", "znbc", "tpa", "nbc plus", "ortb", "btv",
  "mascom tv", "rtc cabo verde", "rtca", "ortc", "rtd", "tvge", "eritv", "grts",
  "rtgb", "ltv", "liberia tv", "zodiak tv", "al mauritania tv", "tvm", "stv",
  "tvs são tomé", "sbc tv", "sntv", "universal tv", "tvt togo", "tv3 play",
  "ltv replay", "tvm malta", "vijesti tv", "san marino rtv", "rtv slo video",
  "pop tv", "planet tv", "chouf tv", "entv", "sudan tv", "fbc tv", "emtv",
  "tv1 samoa", "tonga broadcasting commission", "solomon islands broadcasting corporation",
  "vbtc", "tvk", "v7 tv", "pbs palau", "tuvalu broadcasting"
]);
const CREATOR_PLATFORM_NAMES = new Set([
  "youtube", "facebook videos", "instagram videos & reels", "pinterest video", "snapchat spotlight",
  "naver tv", "kakaotv", "afreecatv", "chzzk", "showroom", "openrec.tv",
  "moj", "josh", "chingari", "sharechat", "dailymotion", "vimeo", "peertube",
  "internet archive", "odysee", "reddit", "rumble", "bitchute", "linkedin video",
  "facebook reels", "tiktok", "twitch", "kick", "bigo live", "niconico", "douyin",
  "kuaishou", "xigua video", "acfun", "huya", "douyu", "56.com", "fc2 video",
  "x (twitter) video", "vk video", "rutube", "aparat", "namasha", "anghami",
  "viddsee", "wistia", "brightcove", "dtube", "videoclip.bg", "vbox7",
  "rustavi 2", "uriminzokkiri", "tcs go"
]);
const ANIMATION_PLATFORM_NAMES = new Set(["crunchyroll", "bilibili", "super cartoons"]);
const EDUCATION_PLATFORM_NAMES = new Set(["coursera", "edx", "khan academy", "mit opencourseware", "ted-ed", "nptel", "swayam", "diksha", "epathshala", "cec", "smart education of china", "utokyo ocw", "kocw", "fun-mooc", "openhpi", "uned abierta", "ulesson", "inspire", "hello tutor", "e-aulas usp", "clickview", "freeschool", "etv"]);
export function platformTypeForName(name: string): PlatformType {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, " ");
  if (ANIMATION_PLATFORM_NAMES.has(normalized)) return "animation";
  if (EDUCATION_PLATFORM_NAMES.has(normalized)) return "education";
  // IPTV is a TV distribution category, not a creator/video-sharing platform.
  if (normalized.includes("iptv")) return "tv";
  if (CREATOR_PLATFORM_NAMES.has(normalized)) return "creator";
  if (OTT_PLATFORM_NAMES.has(normalized)) return "ott";
  if (TV_PLATFORM_NAMES.has(normalized) || /\b(tv|broadcasting|television|channel|network)\b/i.test(name)) return "tv";
  return "creator";
}
export function platformTvSubtypeForName(name: string): PlatformTvSubtype {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, " ");
  return normalized.includes("iptv") ? "iptv" : "channels-networks";
}
export function getPlatformTvSubtype(platform: Pick<Platform, "name" | "tvSubtype">): PlatformTvSubtype {
  return platform.tvSubtype ?? platformTvSubtypeForName(platform.name);
}
export function getPlatformType(platform: Pick<Platform, "name" | "type">): PlatformType {
  return platform.type ?? platformTypeForName(platform.name);
}
export const PLATFORM_TYPE_LABELS = {
  creator: { title: "Video-sharing platforms", description: "Creator accounts, user uploads, channels and supported live streams." },
  ott: { title: "OTT streaming services", description: "Professionally distributed films, series, sports and on-demand catalogues." },
  tv: { title: "TV channels & broadcasters", description: "TV channels and networks, plus IPTV channel services." },
  education: { title: "Educational video platforms", description: "Learning providers with actual video lessons, recorded lectures or course-video libraries. Article-only resources are excluded." },
  animation: { title: "Animation platforms", description: "Dedicated anime and animation services with actual animated video catalogues. Directories and metadata-only databases are excluded." },
} as const;

export const regions: { value: PlatformRegion; label: string }[] = [
  { value: "india", label: "India" },
  { value: "global", label: "Global" },
  { value: "asia", label: "Asia" },
  { value: "americas", label: "Americas" },
  { value: "europe", label: "Europe" },
  { value: "africa", label: "Africa" },
  { value: "oceania", label: "Oceania" },
  { value: "middle-east", label: "Middle East" },
];

export const categories: { value: PlatformCategory; label: string }[] = [
  { value: "all", label: "All" },
  { value: "long-form", label: "Long-form" },
  { value: "short-form", label: "Short-form" },
  { value: "live", label: "Live" },
];

export const platforms: Platform[] = [
  // In-app own platform — uploaded videos appear here as an independent
  // provider (Prism in normal mode). It is not an external site; the
  // platform browser shows the profile's uploaded videos for it.
  linkPlatform({ id: "prism", name: "Prism", url: "https://prism.omnvid.local", icon: "PR", color: "#7C3AED", country: "In-app", region: "global", category: ["long-form"], description: "Your own uploaded videos — the in-app Prism platform for normal-mode content." }),
  linkPlatform({ id: "iptv-org", name: "IPTV-org", url: "https://iptv-org.github.io/", icon: "IP", color: "#2563EB", country: "Global", region: "global", category: ["live"], type: "tv", tvSubtype: "iptv", description: "Community-maintained directory of publicly available live TV channel streams. Provides M3U playlists grouped by country, language and channel category; stream availability and rights vary by channel." }),

  // India
  linkPlatform({ id: "nptel", name: "NPTEL", url: "https://nptel.ac.in", icon: "NP", color: "#1D4ED8", country: "India", region: "india", category: ["long-form"], type: "education", description: "IIT- and IISc-led courses with an extensive library of recorded video lectures." }),
  linkPlatform({ id: "swayam", name: "SWAYAM", url: "https://swayam.gov.in", icon: "SW", color: "#0F766E", country: "India", region: "india", category: ["long-form"], type: "education", description: "Government of India online courses with dedicated video-lecture content." }),
  linkPlatform({ id: "diksha", name: "DIKSHA", url: "https://diksha.gov.in", icon: "DI", color: "#1D4ED8", country: "India", region: "india", category: ["long-form"], type: "education", description: "India’s national school-education platform with curriculum-linked digital lessons, including video content." }),
  linkPlatform({ id: "epathshala", name: "ePathshala", url: "https://epathshala.nic.in", icon: "EP", color: "#0F766E", country: "India", region: "india", category: ["long-form"], type: "education", description: "NCERT educational resource platform offering textbooks and multimedia resources, including educational videos." }),
  linkPlatform({ id: "cec", name: "CEC", url: "https://cec.nic.in/cec", icon: "CE", color: "#7C3AED", country: "India", region: "india", category: ["long-form"], type: "education", description: "University Grants Commission educational multimedia centre with video lectures and Vyas educational broadcasting." }),
  linkPlatform({ id: "jiohotstar", name: "JioHotstar", url: "https://www.jiohotstar.com", icon: "JH", color: "#1F80E0", country: "India", region: "india", category: ["long-form", "live"], description: "Indian movies, series and live sports streaming." }),
  linkPlatform({ id: "zee5", name: "ZEE5", url: "https://www.zee5.com", icon: "Z5", color: "#8230C6", country: "India", region: "india", category: ["long-form"], description: "Indian movies, shows and original series." }),
  linkPlatform({ id: "sonyliv", name: "SonyLIV", url: "https://www.sonyliv.com", icon: "SL", color: "#E0301E", country: "India", region: "india", category: ["long-form", "live"], description: "Indian entertainment, sports and news streaming." }),

  linkPlatform({ id: "moj", name: "Moj", url: "https://mojapp.in", icon: "MJ", color: "#FF4F00", country: "India", region: "india", category: ["short-form"], description: "Short-form videos in Indian languages." }),
  linkPlatform({ id: "josh", name: "Josh", url: "https://joshapp.com", icon: "JS", color: "#FF2D55", country: "India", region: "india", category: ["short-form"], description: "Short vertical videos from Indian creators." }),
  linkPlatform({ id: "chingari", name: "Chingari", url: "https://chingari.io", icon: "CH", color: "#7C3AED", country: "India", region: "india", category: ["short-form"], description: "Short videos and a regional creator community." }),
  linkPlatform({ id: "sharechat", name: "ShareChat", url: "https://sharechat.com", icon: "SC", color: "#E73C52", country: "India", region: "india", category: ["short-form", "long-form"], description: "Regional-language social video feed." }),

  // Global: educational video platforms
  linkPlatform({ id: "coursera", name: "Coursera", url: "https://www.coursera.org", icon: "CO", color: "#0056D2", country: "United States", region: "global", category: ["long-form"], type: "education", description: "Online courses from universities and companies, including video lessons and lectures." }),
  linkPlatform({ id: "edx", name: "edX", url: "https://www.edx.org", icon: "edX", color: "#02262B", country: "United States", region: "global", category: ["long-form"], type: "education", description: "University and professional courses with video-based learning content." }),
  linkPlatform({ id: "khan-academy", name: "Khan Academy", url: "https://www.khanacademy.org", icon: "KA", color: "#14BF96", country: "United States", region: "global", category: ["long-form"], type: "education", description: "Free instructional video lessons and practice across academic subjects." }),
  linkPlatform({ id: "mit-opencourseware", name: "MIT OpenCourseWare", url: "https://ocw.mit.edu", icon: "MIT", color: "#8A1C1C", country: "United States", region: "global", category: ["long-form"], type: "education", description: "Open MIT course materials, including recorded lecture videos for many courses." }),
  linkPlatform({ id: "ted-ed", name: "TED-Ed", url: "https://ed.ted.com", icon: "TE", color: "#E62B1E", country: "United States", region: "global", category: ["long-form"], type: "education", description: "A global library of animated educational video lessons and educator-created learning resources." }),

  // Asia: educational video platforms
  linkPlatform({ id: "smart-education-china", name: "Smart Education of China", url: "https://www.smartedu.cn", icon: "SC", color: "#D32F2F", country: "China", region: "asia", category: ["long-form"], type: "education", description: "National digital education platform with video-rich basic, vocational and higher-education resources." }),
  linkPlatform({ id: "utokyo-ocw", name: "UTokyo OCW", url: "https://ocw.u-tokyo.ac.jp", icon: "UT", color: "#8C1D40", country: "Japan", region: "asia", category: ["long-form"], type: "education", description: "University of Tokyo open courseware with recorded lecture videos and course materials." }),
  linkPlatform({ id: "kocw", name: "KOCW", url: "https://www.kocw.net", icon: "KO", color: "#2563EB", country: "South Korea", region: "asia", category: ["long-form"], type: "education", description: "Korea Open Courseware provides lecture videos and open learning resources from Korean universities." }),

  // Europe: educational video platforms
  linkPlatform({ id: "fun-mooc", name: "FUN-MOOC", url: "https://www.fun-mooc.fr", icon: "FU", color: "#0055A4", country: "France", region: "europe", category: ["long-form"], type: "education", description: "France Université Numérique MOOC platform with online courses containing video lessons." }),
  linkPlatform({ id: "openhpi", name: "openHPI", url: "https://open.hpi.de", icon: "OH", color: "#D71920", country: "Germany", region: "europe", category: ["long-form"], type: "education", description: "German open online learning platform with explanatory videos and interactive exercises, especially in IT." }),
  linkPlatform({ id: "uned-abierta", name: "UNED Abierta", url: "https://unedabierta.uned.es", icon: "UA", color: "#00529B", country: "Spain", region: "europe", category: ["long-form"], type: "education", description: "Open online courses and audiovisual learning materials from Spain’s UNED university." }),

  // Africa: educational video platforms
  linkPlatform({ id: "ulesson", name: "uLesson", url: "https://ulesson.com", icon: "UL", color: "#F59E0B", country: "Nigeria", region: "africa", category: ["long-form"], type: "education", description: "African learning platform with thousands of pre-recorded video lessons and live classes." }),
  linkPlatform({ id: "inspire-nigeria", name: "Inspire", url: "https://inspire.education.gov.ng", icon: "IN", color: "#15803D", country: "Nigeria", region: "africa", category: ["long-form"], type: "education", description: "Federal Ministry of Education e-learning platform with curriculum-aligned video lessons." }),
  linkPlatform({ id: "hello-tutor", name: "Hello Tutor", url: "https://hellotutor.co.za", icon: "HT", color: "#0F766E", country: "South Africa", region: "africa", category: ["long-form"], type: "education", description: "South African learning platform providing free educational videos from schools and teachers." }),

  // South America: educational video platforms
  linkPlatform({ id: "e-aulas-usp", name: "e-Aulas USP", url: "https://eaulas.usp.br", icon: "EU", color: "#0B5E3B", country: "Brazil", region: "americas", category: ["long-form"], type: "education", description: "University of São Paulo’s free video-lesson platform with recorded classes and lectures." }),

  // Oceania: educational video platforms
  linkPlatform({ id: "clickview", name: "ClickView", url: "https://www.clickvieweducation.com/en-au", icon: "CV", color: "#2456A6", country: "Australia", region: "oceania", category: ["long-form"], type: "education", description: "Australian education video library with curriculum-aligned videos for schools." }),
  linkPlatform({ id: "freeschool", name: "FreeSchool", url: "https://freeschool.org.au", icon: "FS", color: "#15803D", country: "Australia", region: "oceania", category: ["long-form"], type: "education", description: "Australian not-for-profit platform with curriculum-aligned video lessons taught by teachers." }),
  linkPlatform({ id: "etv-nz", name: "ETV", url: "https://etv.nz", icon: "ET", color: "#0F766E", country: "New Zealand", region: "oceania", category: ["long-form"], type: "education", description: "New Zealand educational video platform with a searchable on-demand library of more than 150,000 videos." }),

  // Global: long-form and creator platforms with APIs
  apiPlatform({ id: "youtube", name: "YouTube", url: "https://www.youtube.com", icon: "YT", color: "#FF0000", country: "United States", region: "global", category: ["long-form", "short-form", "live"], description: "Videos, Shorts and live streams from YouTube." }, "YouTube Data API v3. Needs YOUTUBE_API_KEY. Regional feeds use YouTube region codes."),
  apiPlatform({ id: "dailymotion", name: "Dailymotion", url: "https://www.dailymotion.com", icon: "DM", color: "#0066DC", country: "France", region: "global", category: ["long-form"], description: "Public video platform with country-level trending." }, "Dailymotion public Data API. No key needed. Country filter applied to feeds."),
  apiPlatform({ id: "vimeo", name: "Vimeo", url: "https://vimeo.com", icon: "VM", color: "#1AB7EA", country: "United States", region: "global", category: ["long-form"], description: "Creator-focused video hosting and staff picks." }, "Vimeo API. Needs VIMEO_ACCESS_TOKEN. The API has no country filter, so regional feeds use keyword search."),
  apiPlatform({ id: "peertube", name: "PeerTube", url: "https://joinpeertube.org", icon: "PT", color: "#F2690D", country: "Federated", region: "global", category: ["long-form", "live"], description: "Federated, open-source video network with many independent instances." }, "PeerTube REST API across several public instances. No key needed. Language filter applied."),
  apiPlatform({ id: "internet-archive", name: "Internet Archive", url: "https://archive.org/details/movies", icon: "IA", color: "#5C6F7B", country: "United States", region: "global", category: ["long-form"], description: "Free public-domain and archival films, including Indian-language titles." }, "Internet Archive advanced search. No key needed. India feed covers Indian-language films."),
  apiPlatform({ id: "odysee", name: "Odysee", url: "https://odysee.com", icon: "OD", color: "#EF1A6C", country: "United States", region: "global", category: ["long-form"], description: "Decentralized video platform on the LBRY network." }, "Odysee claim search. No key needed. Worldwide feed only."),
  apiPlatform({ id: "reddit-video", name: "Reddit", url: "https://www.reddit.com/r/videos", icon: "RD", color: "#FF4500", country: "United States", region: "global", category: ["long-form", "short-form"], description: "Video posts from Reddit communities." }, "Reddit video posts. No key needed: uses Reddit's public JSON when no OAuth keys are set; OAuth (REDDIT_CLIENT_ID/SECRET) is used when configured for higher rate limits."),
  linkPlatform({ id: "amazon-prime-video", name: "Amazon Prime Video", url: "https://www.primevideo.com", icon: "AV", color: "#00A8E1", country: "United States", region: "global", category: ["long-form", "live"], description: "Amazon's subscription streaming service with films, series and live channels." }),
  linkPlatform({ id: "rumble", name: "Rumble", url: "https://rumble.com", icon: "RB", color: "#85C742", country: "Canada", region: "global", category: ["long-form", "live"], description: "Video platform for news, commentary and creators." }),
  linkPlatform({ id: "bitchute", name: "BitChute", url: "https://www.bitchute.com", icon: "BC", color: "#EE6E1D", country: "Global", region: "global", category: ["long-form"], description: "Creator video platform." }),
  linkPlatform({ id: "nebula", name: "Nebula", url: "https://nebula.tv", icon: "NB", color: "#4B3EFF", country: "United States", region: "global", category: ["long-form"], description: "Creator-owned video streaming service." }),
  linkPlatform({ id: "crunchyroll", name: "Crunchyroll", url: "https://www.crunchyroll.com", icon: "CR", color: "#F47521", country: "United States", region: "global", category: ["long-form"], type: "animation", description: "Dedicated anime streaming service with a catalogue of animated series and films." }),
  linkPlatform({ id: "super-cartoons", name: "Super Cartoons", url: "https://www.supercartoons.net", icon: "SC", color: "#F59E0B", country: "United States", region: "global", category: ["long-form"], type: "animation", description: "Free online cartoon video library featuring classic animated shorts and series." }),
  linkPlatform({ id: "linkedin-video", name: "LinkedIn Video", url: "https://www.linkedin.com/feed/", icon: "LI", color: "#0A66C2", country: "United States", region: "global", category: ["long-form"], description: "Professional video posts and live events." }),
  apiPlatform({ id: "facebook-page-videos", name: "Facebook Videos", url: "https://www.facebook.com/watch/", icon: "FB", color: "#1877F2", country: "United States", region: "global", category: ["long-form", "live"], description: "Video posts published by a Facebook Page connected by the account owner." }, "Meta Graph API Page Feed. Requires a Page admin token, pages_read_engagement and pages_read_user_content; app review may be required. Video post access is limited to Pages the token holder administers."),
  linkPlatform({ id: "facebook-reels", name: "Facebook Reels", url: "https://www.facebook.com/reel/", icon: "FR", color: "#1877F2", country: "United States", region: "global", category: ["short-form"], description: "Short-form Reels on Facebook. Opens on Facebook because the Page Reels read edge is not available." }),

  // Global: short-form
  apiPlatform({ id: "instagram-reels", name: "Instagram Videos & Reels", url: "https://www.instagram.com/reels/", icon: "IG", color: "#E1306C", country: "United States", region: "global", category: ["long-form", "short-form", "live"], description: "Video posts and Reels from the connected Instagram professional account." }, "Official Instagram API with Instagram Login. Requires INSTAGRAM_USER_ID and INSTAGRAM_ACCESS_TOKEN with instagram_business_basic permission; content is limited to the connected professional account."),
  apiPlatform({ id: "tiktok", name: "TikTok", url: "https://www.tiktok.com", icon: "TT", color: "#010101", country: "Global", region: "global", category: ["short-form"], description: "Short-form video platform for creators worldwide." }, "TikTok trending via TikTok Creative Center's public Top Contents endpoint. No key needed. Unofficial; may change without notice."),
  linkPlatform({ id: "snapchat-spotlight", name: "Snapchat Spotlight", url: "https://www.snapchat.com/spotlight", icon: "SS", color: "#FFFC00", country: "United States", region: "global", category: ["short-form"], description: "Public short videos from Snapchat." }),
  apiPlatform({ id: "pinterest-video", name: "Pinterest Video", url: "https://www.pinterest.com/videos/", icon: "PV", color: "#E60023", country: "United States", region: "global", category: ["short-form"], description: "Video Pins published by the connected Pinterest account." }, "Official Pinterest API v5. Requires PINTEREST_ACCESS_TOKEN with pins:read. Reads Pins owned by the connected account; video file URLs may require additional Pinterest approval, so playback uses the Pin embed."),

  // Live
  apiPlatform({ id: "twitch", name: "Twitch", url: "https://www.twitch.tv", icon: "TV", color: "#9146FF", country: "United States", region: "global", category: ["live"], description: "Live game, music and talk streams." }, "Twitch Helix API. Needs TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET. Live streams filtered by language."),
  linkPlatform({ id: "kick", name: "Kick", url: "https://kick.com", icon: "KK", color: "#53FC18", country: "Global", region: "global", category: ["live"], description: "Live streaming platform for gaming and talk." }),
  linkPlatform({ id: "afreecatv", name: "AfreecaTV", url: "https://www.afreecatv.com", icon: "AF", color: "#1A8BFF", country: "South Korea", region: "asia", category: ["live"], description: "Live broadcasting from Korean creators." }),
  linkPlatform({ id: "bigo-live", name: "BIGO LIVE", url: "https://www.bigo.tv", icon: "BG", color: "#F7B500", country: "Singapore", region: "asia", category: ["live"], description: "Live video streaming app." }),

  // Asia
  apiPlatform({ id: "bilibili", name: "Bilibili", url: "https://www.bilibili.com", icon: "BL", color: "#00A1D6", country: "China", region: "asia", category: ["long-form", "short-form"], type: "animation", description: "Chinese video platform with a substantial anime and animation catalogue." }, "Bilibili public ranking API. No key needed. Worldwide ranking, mostly Chinese-language."),
  apiPlatform({ id: "niconico", name: "Niconico", url: "https://www.nicovideo.jp", icon: "NC", color: "#252525", country: "Japan", region: "asia", category: ["long-form"], description: "Japanese video platform with timed comments." }, "Niconico Snapshot Search API. No key needed. Popular feed via keyword-less view-count search. May be blocked on some networks."),
  linkPlatform({ id: "douyin", name: "Douyin", url: "https://www.douyin.com", icon: "DY", color: "#161823", country: "China", region: "asia", category: ["short-form"], description: "China's short-video app and TikTok's sister app." }),
  linkPlatform({ id: "kuaishou", name: "Kuaishou", url: "https://www.kuaishou.com", icon: "KS", color: "#FF5000", country: "China", region: "asia", category: ["short-form", "live"], description: "Short videos and live streaming." }),
  linkPlatform({ id: "kwai", name: "Kwai", url: "https://www.kwai.com", icon: "KW", color: "#FF7A00", country: "China", region: "asia", category: ["short-form"], description: "International short-video app from Kuaishou." }),
  linkPlatform({ id: "likee", name: "Likee", url: "https://likee.video", icon: "LK", color: "#FF4DA6", country: "Singapore", region: "asia", category: ["short-form"], description: "Short-form video and creator app." }),
  linkPlatform({ id: "youku", name: "Youku", url: "https://www.youku.com", icon: "YK", color: "#1E9DFF", country: "China", region: "asia", category: ["long-form"], description: "Chinese long-form video platform." }),
  linkPlatform({ id: "iqiyi", name: "iQIYI", url: "https://www.iq.com", icon: "IQ", color: "#00BE06", country: "China", region: "asia", category: ["long-form"], description: "Chinese streaming service for series and films." }),
  linkPlatform({ id: "tencent-video", name: "Tencent Video", url: "https://v.qq.com", icon: "TX", color: "#FF6600", country: "China", region: "asia", category: ["long-form"], description: "Tencent's long-form video streaming service." }),
  linkPlatform({ id: "naver-tv", name: "Naver TV", url: "https://tv.naver.com", icon: "NV", color: "#03C75A", country: "South Korea", region: "asia", category: ["long-form", "live"], description: "Korean video, clips and live content on Naver." }),
  linkPlatform({ id: "vidio", name: "Vidio", url: "https://www.vidio.com", icon: "VD", color: "#E4002B", country: "Indonesia", region: "asia", category: ["long-form", "live"], description: "Indonesian streaming service for shows and sports." }),

  // Americas, Europe, Middle East
  linkPlatform({ id: "globoplay", name: "Globoplay", url: "https://globoplay.globo.com", icon: "GP", color: "#E50A1F", country: "Brazil", region: "americas", category: ["long-form", "live"], description: "Brazilian streaming service for TV channels and shows." }),
  apiPlatform({ id: "x-video", name: "X (Twitter) Video", url: "https://x.com/explore/tabs/videos", icon: "X", color: "#010101", country: "United States", region: "americas", category: ["long-form", "short-form"], description: "Video posts on X." }, "X API v2 search. Needs X_BEARER_TOKEN. Only the latest feed is available via the search API."),
  linkPlatform({ id: "vk-video", name: "VK Video", url: "https://vk.com/video", icon: "VK", color: "#0077FF", country: "Russia", region: "europe", category: ["long-form", "live"], description: "Russian video platform owned by VK." }),
  linkPlatform({ id: "rutube", name: "Rutube", url: "https://rutube.ru", icon: "RT", color: "#00A3FF", country: "Russia", region: "europe", category: ["long-form"], description: "Russian video-sharing platform." }),
  linkPlatform({ id: "shahid", name: "Shahid", url: "https://shahid.mbc.net", icon: "SH", color: "#6B1F7C", country: "Saudi Arabia", region: "middle-east", category: ["long-form"], description: "Arabic streaming service for series and films." }),
];

export function platformById(id: string): Platform | undefined {
  return getAllPlatforms().find((platform) => platform.id === id);
}

/* --------------------------- runtime discovered platforms --------------------------- */
/*
 * Video platforms discovered by the Atlas Discovery Agent and added by the
 * user. Persisted in localStorage. Discovered platforms are "link" access
 * (they open on their own site — no public discovery API), so they appear in
 * the Platform directory as browsable entries. They merge into the platform
 * list via getAllPlatforms() so the PlatformBrowser shows them too.
 */

const RUNTIME_PLATFORMS_KEY = "omnvid.platforms.runtime.v1";

function readRuntimePlatforms(): Platform[] {
  if (typeof window === "undefined") return [];
  // Until the app hydrates, return the SSR-safe default so the first
  // client render matches the server HTML (avoids hydration mismatches
  // from persisted localStorage data the server never sees).
  if (!isHydrated()) return [];
  try {
    const raw = window.localStorage.getItem(RUNTIME_PLATFORMS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Platform[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRuntimePlatforms(items: Platform[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(RUNTIME_PLATFORMS_KEY, JSON.stringify(items));
}

/** Runtime-discovered platforms added by the user. */
export function getRuntimePlatforms(): Platform[] {
  return readRuntimePlatforms();
}

/** Adds a discovered platform (idempotent on id). */
export function addRuntimePlatform(platform: Platform): void {
  const items = readRuntimePlatforms().filter((p) => p.id !== platform.id);
  items.push(platform);
  writeRuntimePlatforms(items);
}

/** Removes a runtime-discovered platform by id. */
export function removeRuntimePlatform(id: string): void {
  writeRuntimePlatforms(readRuntimePlatforms().filter((p) => p.id !== id));
}

/** All platforms: the built-in list merged with user-discovered ones. */
export function getAllPlatforms(): Platform[] {
  return [...platforms, ...getRuntimePlatforms()];
}

/** Returns a text color that stays readable on a dark background for very dark brand colors. */
export function readableColor(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  return luminance < 0.2 ? "#a3a3a3" : hex;
}
