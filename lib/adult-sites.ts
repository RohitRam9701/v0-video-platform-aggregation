import { isHydrated } from "@/lib/hydration";
import type { MediaItem } from "@/lib/aggregator/types";
import { adultSubcategoriesOf } from "@/lib/adult-categories";

/**
 * SEPARATE ADULT MODE — SITE LIST (user-managed) + VIDEO LOADING CONFIG.
 *
 * These sites only appear once Adult Mode is enabled AND unlocked for an
 * eligible (non-child) profile with a valid 18+ date of birth and PIN. They
 * never appear in OmniVid's normal feeds or search — they live entirely in the
 * separate Adult Mode.
 *
 * Each site can either be:
 *   - a VIDEO source (kind: "video") that loads real videos into the Adult
 *     Mode feed/search and plays them in the built-in player, OR
 *   - a LINK-only site (no kind) that simply opens on its own website.
 *
 * Video-source fields:
 *   - searchUrl   : search results page; use {q} for the query, {id} not used.
 *   - watchUrl    : the watch page URL; use {id} for the video id. The scraper
 *                   builds a regex from this to extract video ids from the
 *                   search HTML, so the URL shape here defines what it finds.
 *   - embedUrl    : iframe player URL; use {id}. If set, the video plays
 *                   inside OmniVid's player (when the site allows cross-origin
 *                   embedding). If a site blocks embedding, playback opens the
 *                   watch page externally automatically.
 *   - thumbPattern : optional thumbnail URL template with {id}.
 *
 * To add a site with real in-app playback, provide searchUrl + watchUrl +
 * embedUrl. To add a site that only opens externally, just provide url.
 */
export type AdultSiteKind = "video" | "live" | "link";

export type AdultSiteType = "video-sharing" | "tube" | "studio" | "ott" | "tv" | "education" | "animation";

export const ADULT_SITE_TYPES: { id: AdultSiteType; label: string; description: string }[] = [
  { id: "video-sharing", label: "Video-sharing platforms", description: "Platforms where an individual creator can register and publish their own videos." },
  { id: "tube", label: "Tube sites", description: "Video libraries that do not provide a general individual video-upload pathway." },
  { id: "studio", label: "Studios & premium video sites", description: "Publisher-operated catalogues where videos are supplied by the studio or its contracted partners." },
  { id: "ott", label: "OTT streaming services", description: "Adult-oriented on-demand services distributing original films and series." },
  { id: "tv", label: "TV channels & broadcasters", description: "Dedicated adult television channels and broadcasters." },
  { id: "education", label: "Educational video platforms", description: "Sexual-health and relationship education providers with actual video libraries." },
  { id: "animation", label: "Animation platforms", description: "Dedicated anime and cartoon services with actual animated video catalogues." },
];

export interface AdultSite {
  id: string;
  name: string;
  url: string;
  /** Search results page URL with {q}. Also used to open search externally. */
  searchUrl?: string;
  /** Category ids from `ADULT_CATEGORIES` (excluding the virtual "all"). */
  categories?: string[];
  /** "video" loads real videos; "live" marks live content; "link" opens externally. */
  kind?: AdultSiteKind;
  /** Watch page URL with {id}. Defines the video-id shape the scraper extracts. */
  watchUrl?: string;
  /** Iframe player URL with {id}. Enables in-app playback. */
  embedUrl?: string;
  /** Optional thumbnail URL template with {id}. */
  thumbPattern?: string;
}

/** Minimal platform info so adult-site video cards render like normal ones. */
export interface AdultPlatformInfo {
  id: string;
  name: string;
  color: string;
  icon: string;
}

/** Stable hex color derived from a site id, for card badges. */
export function colorForSite(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  const r = (hash >> 16) & 255;
  const g = (hash >> 8) & 255;
  const b = hash & 255;
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b
    .toString(16)
    .padStart(2, "0")}`;
}

/** Two-letter icon from a site name. */
export function iconForSite(name: string): string {
  const letters = name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase();
  return letters || "AV";
}

/** Looks up adult-site platform info (for video cards that aren't in platforms.ts). */
export function adultPlatformById(id: string): AdultPlatformInfo | undefined {
  const site = ADULT_SITES.find((s) => s.id === id);
  if (!site) return undefined;
  return {
    id: site.id,
    name: site.name,
    color: colorForSite(site.id),
    icon: iconForSite(site.name),
  };
}

/** Looks up a full adult-site entry (categories, video config, etc.) by id. */
export function adultSiteById(id: string): AdultSite | undefined {
  return ADULT_SITES.find((s) => s.id === id);
}

/**
 * Classifies only actual video-publishing sources. Individual creator upload
 * programs belong to video-sharing even when the site brands itself as a tube
 * or premium service. Viewer-only tube libraries and studio catalogues remain
 * separate. OTT, TV and education are classified independently from the
 * upload model. Article-only resources and live-only services are not forced
 * into a video-provider class.
 */
const INDIVIDUAL_UPLOAD_SITE_IDS = new Set([
  "pornhub", "xvideos", "xnxx", "xhamster", "spankbang", "erome", "chaturbate", "livejasmin",
  "youtube", "reddit-video", "dailymotion", "vimeo", "peertube",
]);
const ADULT_OTT_SITE_IDS = new Set([
  "ullu", "kooku", "primeshots", "rabbit-original", "dorcel-vision", "dorcel-club", "xillimite",
]);
const ADULT_TV_SITE_IDS = new Set(["dorcel-tv", "dorcel-xxx", "playboy-tv"]);
const ADULT_EDUCATION_SITE_IDS = new Set(["amaze", "planned-parenthood"]);
const ANIMATION_SITE_IDS = new Set(["crunchyroll", "bilibili-tv", "super-cartoons"]);

/** Source type is independent of subject tags; creator publishing takes precedence. */
export function adultSiteType(site: AdultSite | undefined): AdultSiteType | undefined {
  if (!site) return undefined;
  const cats = site.categories ?? [];
  if (
    cats.includes("video-platforms-in-app-platform") ||
    cats.some((id) => id.startsWith("creator-platforms-")) ||
    INDIVIDUAL_UPLOAD_SITE_IDS.has(site.id)
  ) return "video-sharing";
  if (cats.includes("video-platforms-free-tube-sites")) return "tube";
  if (cats.includes("video-platforms-premium-studios")) return "studio";
  if (ADULT_OTT_SITE_IDS.has(site.id)) return "ott";
  if (ADULT_TV_SITE_IDS.has(site.id)) return "tv";
  if (ADULT_EDUCATION_SITE_IDS.has(site.id)) return "education";
  if (ANIMATION_SITE_IDS.has(site.id)) return "animation";
  return undefined;
}

export const ADULT_SITES: AdultSite[] = [
  // In-app own platform — adult-mode uploaded videos appear here as an
  // independent provider (Spectrum). It is not an external site; the adult
  // platform browser / feed show the profile's adult-mode uploads for it.
  { id: "spectrum", name: "Spectrum", url: "https://spectrum.omnvid.local", categories: ["video-platforms-in-app-platform"], kind: "video" },
  // General video-sharing networks retained because their policies still allow
  // relevant age-restricted, educational, documentary, artistic or community video.
  { id: "youtube", name: "YouTube", url: "https://www.youtube.com" },
  { id: "reddit-video", name: "Reddit Video", url: "https://www.reddit.com" },
  { id: "dailymotion", name: "Dailymotion", url: "https://www.dailymotion.com" },
  { id: "vimeo", name: "Vimeo", url: "https://vimeo.com" },
  { id: "peertube", name: "PeerTube", url: "https://joinpeertube.org/instances" },
  { id: "pornhub", name: "Pornhub", url: "https://www.pornhub.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://www.pornhub.com/search?q={q}", watchUrl: "https://www.pornhub.com/view_video.php?viewkey={id}", embedUrl: "https://www.pornhub.com/embed/{id}", thumbPattern: "https://ci.phncdn.com/videos/{id}/" },
  { id: "xvideos", name: "XVideos", url: "https://www.xvideos.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://www.xvideos.com/?q={q}&stype=relevance", watchUrl: "https://www.xvideos.com/video{id}/", embedUrl: "https://www.xvideos.com/embedframe/{id}" },
  { id: "xnxx", name: "XNXX", url: "https://www.xnxx.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://www.xnxx.com/search?q={q}", watchUrl: "https://www.xnxx.com/video-{id}/" },
  { id: "xhamster", name: "XHamster", url: "https://xhamster.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://xhamster.com/search?q={q}", watchUrl: "https://xhamster.com/videos/{id}", embedUrl: "https://xhamster.com/xembed.php?video={id}" },
  { id: "redtube", name: "RedTube", url: "https://www.redtube.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://www.redtube.com/?q={q}", watchUrl: "https://www.redtube.com/{id}", embedUrl: "https://embed.redtube.com/?id={id}" },
  { id: "youporn", name: "YouPorn", url: "https://www.youporn.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://www.youporn.com/search/?q={q}", watchUrl: "https://www.youporn.com/watch/{id}", embedUrl: "https://www.youporn.com/embed/{id}" },
  { id: "eporner", name: "EPorner", url: "https://www.eporner.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://www.eporner.com/search/?q={q}", watchUrl: "https://www.eporner.com/video/{id}/", embedUrl: "https://www.eporner.com/embed/{id}/" },
  { id: "spankbang", name: "SpankBang", url: "https://spankbang.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://spankbang.com/s/{q}", watchUrl: "https://spankbang.com/{id}/", embedUrl: "https://spankbang.com/{id}/embed/" },
  { id: "tnaflix", name: "TNAFlix", url: "https://www.tnaflix.com", categories: ["video-platforms-free-tube-sites"] },
  { id: "porn300", name: "Porn300", url: "https://www.porn300.com", categories: ["video-platforms-free-tube-sites"] },
  { id: "beeg", name: "Beeg", url: "https://beeg.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://beeg.com/?q={q}", watchUrl: "https://beeg.com/?v={id}", embedUrl: "https://beeg.com/-{id}" },
  { id: "tube8", name: "Tube8", url: "https://www.tube8.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://www.tube8.com/search?q={q}", watchUrl: "https://www.tube8.com/{id}", embedUrl: "https://www.tube8.com/embed/{id}/" },
  { id: "pornone", name: "PornOne", url: "https://pornone.com", categories: ["video-platforms-free-tube-sites"] },
  { id: "hqporner", name: "HQPorner", url: "https://hqporner.com", categories: ["video-platforms-free-tube-sites"], kind: "video", searchUrl: "https://hqporner.com/search?q={q}", watchUrl: "https://hqporner.com/video/{id}", embedUrl: "https://hqporner.com/embed/{id}" },
  { id: "erome", name: "Erome", url: "https://www.erome.com", categories: ["video-platforms-free-tube-sites"] },
  { id: "brazzers", name: "Brazzers", url: "https://www.brazzers.com", categories: ["video-platforms-premium-studios"] },
  { id: "evil-angel", name: "Evil Angel", url: "https://www.evilangel.com", categories: ["video-platforms-premium-studios"] },
  { id: "vixen", name: "Vixen", url: "https://www.vixen.com", categories: ["video-platforms-premium-studios"] },
  { id: "bellesa", name: "Bellesa", url: "https://www.bellesa.co", categories: ["video-platforms-premium-studios"] },
  { id: "adult-time", name: "Adult Time", url: "https://www.adulttime.com", categories: ["video-platforms-premium-studios"] },
  { id: "bangbros", name: "BangBros", url: "https://bangbros.com", categories: ["video-platforms-premium-studios"] },
  { id: "reality-kings", name: "Reality Kings", url: "https://www.realitykings.com", categories: ["video-platforms-premium-studios"] },
  { id: "pure-taboo", name: "Pure Taboo", url: "https://www.puretaboo.com", categories: ["video-platforms-premium-studios"] },
  { id: "tushy", name: "Tushy", url: "https://www.tushy.com", categories: ["video-platforms-premium-studios"] },
  { id: "deeper", name: "Deeper", url: "https://deeper.com", categories: ["video-platforms-premium-studios"] },
  { id: "blacked", name: "Blacked", url: "https://www.blacked.com", categories: ["video-platforms-premium-studios"] },
  { id: "girlsway", name: "Girlsway", url: "https://www.girlsway.com", categories: ["video-platforms-premium-studios"] },
  { id: "team-skeet", name: "Team Skeet", url: "https://teamskeet.com", categories: ["video-platforms-premium-studios"] },
  { id: "naughty-america", name: "Naughty America", url: "https://www.naughtyamerica.com", categories: ["video-platforms-premium-studios"] },
  { id: "digital-playground", name: "Digital Playground", url: "https://www.digitalplayground.com", categories: ["video-platforms-premium-studios"] },
  { id: "private", name: "Private", url: "https://www.private.com", categories: ["video-platforms-premium-studios"] },
  // OTT services with adult-oriented original series and on-demand catalogues.
  // ULLU is retained as requested; availability in India may be affected by government blocking orders.
  { id: "ullu", name: "ULLU", url: "https://www.ullu.app" },
  { id: "kooku", name: "Kooku", url: "https://www.kooku.net" },
  { id: "primeshots", name: "PrimeShots", url: "https://www.primeshots.app" },
  { id: "rabbit-original", name: "Rabbit Original", url: "https://www.rabbitoriginal.com" },
  { id: "dorcel-vision", name: "DORCEL Vision", url: "https://www.dorcelvision.com/en" },
  { id: "dorcel-club", name: "DORCEL Club", url: "https://www.dorcelclub.com" },
  { id: "xillimite", name: "XILLIMITÉ", url: "https://www.xillimite.com" },

  // Animation providers retained as a distinct source type in Unrestricted Mode.
  // These are video catalogues, not anime metadata-only directories.
  { id: "crunchyroll", name: "Crunchyroll", url: "https://www.crunchyroll.com" },
  { id: "bilibili-tv", name: "Bilibili", url: "https://www.bilibili.tv/en" },
  { id: "super-cartoons", name: "Super Cartoons", url: "https://www.supercartoons.net" },

  // Dedicated adult TV channels and broadcasters.
  { id: "dorcel-tv", name: "DORCEL TV", url: "https://www.dorcel.com/group/en/tv-channels/" },
  { id: "dorcel-xxx", name: "DORCEL XXX", url: "https://www.dorcel.com/group/en/tv-channels/" },
  { id: "playboy-tv", name: "Playboy TV Europe", url: "https://www.primevideo.com/channel/57adbea6-2ff6-beee-2cea-41f320d6e84b" },
  { id: "onlyfans", name: "OnlyFans", url: "https://onlyfans.com", categories: ["creator-platforms-subscription-platforms"] },
  { id: "fansly", name: "Fansly", url: "https://fansly.com", categories: ["creator-platforms-subscription-platforms"] },
  { id: "manyvids", name: "ManyVids", url: "https://www.manyvids.com", categories: ["creator-platforms-subscription-platforms"] },
  { id: "clips4sale", name: "Clips4Sale", url: "https://www.clips4sale.com", categories: ["creator-platforms-clip-markets", "fetish-bdsm-bdsm-domination"] },
  { id: "loyalfans", name: "LoyalFans", url: "https://www.loyalfans.com", categories: ["creator-platforms-subscription-platforms"] },
  { id: "fancentro", name: "FanCentro", url: "https://fancentro.com", categories: ["creator-platforms-subscription-platforms"] },
  { id: "justfor-fans", name: "JustFor.fans", url: "https://justfor.fans", categories: ["creator-platforms-subscription-platforms"] },
  { id: "fanvue", name: "Fanvue", url: "https://www.fanvue.com", categories: ["creator-platforms-subscription-platforms"] },
  { id: "mym", name: "MYM", url: "https://mym.fans", categories: ["creator-platforms-subscription-platforms"] },
  { id: "admireme", name: "AdmireMe", url: "https://admireme.vip", categories: ["creator-platforms-subscription-platforms"] },
  { id: "iwantclips", name: "iWantClips", url: "https://iwantclips.com", categories: ["creator-platforms-subscription-platforms"] },
  { id: "passes", name: "Passes", url: "https://passes.com", categories: ["creator-platforms-subscription-platforms"] },
  { id: "chaturbate", name: "Chaturbate", url: "https://chaturbate.com", categories: ["live-cams-live-video-cams"] },
  { id: "stripchat", name: "Stripchat", url: "https://stripchat.com", categories: ["live-cams-live-video-cams"] },
  { id: "livejasmin", name: "LiveJasmin", url: "https://www.livejasmin.com", categories: ["live-cams-live-video-cams"] },
  { id: "camsoda", name: "CamSoda", url: "https://www.camsoda.com", categories: ["live-cams-live-video-cams"] },
  { id: "bongacams", name: "BongaCams", url: "https://bongacams.com", categories: ["live-cams-live-video-cams"] },
  { id: "myfreecams", name: "MyFreeCams", url: "https://www.myfreecams.com", categories: ["live-cams-live-video-cams"] },
  { id: "cam4", name: "CAM4", url: "https://www.cam4.com", categories: ["live-cams-live-video-cams"] },
  { id: "flirt4free", name: "Flirt4Free", url: "https://www.flirt4free.com", categories: ["live-cams-live-video-cams"] },
  { id: "streamate", name: "Streamate", url: "https://www.streamate.com", categories: ["live-cams-live-video-cams"] },
  { id: "jerkmate", name: "Jerkmate", url: "https://jerkmate.com", categories: ["live-cams-live-video-cams"] },
  { id: "imlive", name: "ImLive", url: "https://www.imlive.com", categories: ["live-cams-live-video-cams"] },
  { id: "xlovecam", name: "XLoveCam", url: "https://www.xlovecam.com", categories: ["live-cams-live-video-cams"] },
  { id: "sextpanther", name: "SextPanther", url: "https://sextpanther.com", categories: ["live-cams-live-video-cams"] },
  { id: "niteflirt", name: "NiteFlirt", url: "https://www.niteflirt.com", categories: ["live-cams-phone-chat"] },
  { id: "kink-com", name: "Kink.com", url: "https://www.kink.com", categories: ["fetish-bdsm-bdsm-domination"] },
  { id: "fetlife", name: "FetLife", url: "https://fetlife.com", categories: ["fetish-bdsm-bdsm-domination"] },
  { id: "alt-com", name: "Alt.com", url: "https://www.alt.com", categories: ["fetish-bdsm-bdsm-domination"] },
  { id: "femdom-empire", name: "Femdom Empire", url: "https://femdomempire.com", categories: ["fetish-bdsm-bdsm-domination"] },
  { id: "bound-gods", name: "Bound Gods", url: "https://www.boundgods.com", categories: ["fetish-bdsm-bdsm-domination"] },
  { id: "house-of-gord", name: "House of Gord", url: "https://houseofgord.com", categories: ["fetish-bdsm-bdsm-domination"] },
  { id: "bondage-com", name: "Bondage.com", url: "https://www.bondage.com", categories: ["fetish-bdsm-bdsm-domination"] },
  { id: "pascalssubsluts", name: "PascalsSubSluts", url: "https://pascalssubsluts.com", categories: ["fetish-bdsm-bdsm-domination"] },
  { id: "loveherfeet", name: "LoveHerFeet", url: "https://loveherfeet.com", categories: ["fetish-bdsm-fetish-sites"] },
  { id: "thebestfetishsites", name: "TheBestFetishSites", url: "https://thebestfetishsites.com", categories: ["fetish-bdsm-fetish-sites"] },
  { id: "literotica", name: "Literotica", url: "https://www.literotica.com", categories: ["erotic-media-erotic-stories"] },
  { id: "lush-stories", name: "Lush Stories", url: "https://www.lushstories.com", categories: ["erotic-media-erotic-stories"] },
  { id: "archive-of-our-own", name: "Archive of Our Own", url: "https://archiveofourown.org", categories: ["erotic-media-erotic-stories"] },
  { id: "nifty-archive", name: "Nifty Archive", url: "https://www.nifty.org", categories: ["erotic-media-erotic-stories"] },
  { id: "kristen-archives", name: "Kristen Archives", url: "https://www.kristen-archives.com", categories: ["erotic-media-erotic-stories"] },
  { id: "storiesonline", name: "StoriesOnline", url: "https://storiesonline.net", categories: ["erotic-media-erotic-stories"] },
  { id: "bdsm-cafe", name: "BDSM Cafe", url: "https://www.bdsmcafe.com", categories: ["erotic-media-erotic-stories"] },
  { id: "mcstories", name: "MCStories", url: "https://mcstories.com", categories: ["erotic-media-erotic-stories"] },
  { id: "asstr", name: "ASSTR", url: "https://asstr.org", categories: ["erotic-media-erotic-stories"] },
  { id: "bellesa-stories", name: "Bellesa Stories", url: "https://www.bellesa.co", categories: ["erotic-media-erotic-stories"] },
  { id: "smutlib", name: "SmutLib", url: "https://smutlib.com", categories: ["erotic-media-erotic-stories"] },
  { id: "quinn", name: "Quinn", url: "https://www.tryquinn.com", categories: ["erotic-media-erotic-audio"] },
  { id: "dipsea", name: "Dipsea", url: "https://www.dipsea.com", categories: ["erotic-media-erotic-audio"] },
  { id: "bloom-stories", name: "Bloom Stories", url: "https://www.bloomstories.com", categories: ["erotic-media-erotic-audio"] },
  { id: "audiodesires", name: "Audiodesires", url: "https://audiodesires.com", categories: ["erotic-media-erotic-audio"] },
  { id: "ferly", name: "Ferly", url: "https://weareferly.com", categories: ["erotic-media-erotic-audio"] },
  { id: "bellesa-audio", name: "Bellesa Audio", url: "https://www.bellesa.co", categories: ["erotic-media-erotic-audio"] },
  { id: "r-gonewildaudio", name: "r/GoneWildAudio", url: "https://www.reddit.com/r/gonewildaudio/", categories: ["erotic-media-erotic-audio"] },
  { id: "soundgasm", name: "Soundgasm", url: "https://soundgasm.net", categories: ["erotic-media-erotic-audio"] },
  { id: "literotica-audio", name: "Literotica Audio", url: "https://www.literotica.com", categories: ["erotic-media-erotic-audio"] },
  { id: "planned-parenthood", name: "Planned Parenthood", url: "https://www.plannedparenthood.org", categories: ["sex-education-health-sex-education"] },
  { id: "scarleteen", name: "Scarleteen", url: "https://www.scarleteen.com", categories: ["sex-education-health-sex-education"] },
  { id: "bedsider", name: "Bedsider", url: "https://www.bedsider.org", categories: ["sex-education-health-sex-education"] },
  { id: "sex-etc", name: "Sex, Etc.", url: "https://sexetc.org", categories: ["sex-education-health-sex-education"] },
  { id: "amaze", name: "AMAZE", url: "https://amaze.org", categories: ["sex-education-health-sex-education"] },
  { id: "go-ask-alice", name: "Go Ask Alice!", url: "https://goaskalice.columbia.edu", categories: ["sex-education-health-sex-education"] },
  { id: "i-wanna-know", name: "I Wanna Know", url: "https://www.iwannaknow.org", categories: ["sex-education-health-sex-education"] },
  { id: "power-to-decide", name: "Power to Decide", url: "https://powertodecide.org", categories: ["sex-education-health-sex-education"] },
  { id: "guerrilla-sex-ed", name: "Guerrilla Sex Ed", url: "https://guerrillasexed.org", categories: ["sex-education-health-sex-education"] },
  { id: "sex-positive-families", name: "Sex Positive Families", url: "https://sexpositivefamilies.com", categories: ["sex-education-health-sex-education"] },
  { id: "kinsey-institute", name: "Kinsey Institute", url: "https://kinseyinstitute.org", categories: ["sex-education-health-sex-education"] },
];

/** Returns only well-formed site entries (https URLs, valid searchUrl). */
export function validAdultSites(): AdultSite[] {
  const valid = (site: AdultSite) =>
    /^https:\/\//i.test(site.url) &&
    (!site.searchUrl ||
      (/^https:\/\//i.test(site.searchUrl) && site.searchUrl.includes("{q}"))) &&
    (!site.watchUrl || /^https:\/\//i.test(site.watchUrl)) &&
    (!site.embedUrl || /^https:\/\//i.test(site.embedUrl));

  // Merge the static list with sites the user discovered and added at runtime
  // (via the Atlas Discovery Agent), so discovered adult sites appear in
  // Adult Mode immediately.
  return [...ADULT_SITES, ...getRuntimeAdultSites()].filter(valid);
}

/* --------------------------- runtime discovered sites --------------------------- */
/*
 * Sites discovered by the Atlas Discovery Agent and added by the user.
 * Persisted in localStorage so they survive across sessions. These merge into
 * the Adult Mode site list (see validAdultSites) so discovered adult sites are
 * usable in Adult Mode without editing code.
 */

const RUNTIME_ADULT_KEY = "omnvid.adult-sites.runtime.v1";

function readRuntimeAdult(): AdultSite[] {
  if (typeof window === "undefined") return [];
  // Until the app hydrates, return the SSR-safe default so the first
  // client render matches the server HTML (avoids hydration mismatches
  // from persisted localStorage data the server never sees).
  if (!isHydrated()) return [];
  try {
    const raw = window.localStorage.getItem(RUNTIME_ADULT_KEY);
    const parsed = raw ? (JSON.parse(raw) as AdultSite[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRuntimeAdult(sites: AdultSite[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(RUNTIME_ADULT_KEY, JSON.stringify(sites));
}

/** Sites discovered and added by the user at runtime. */
export function getRuntimeAdultSites(): AdultSite[] {
  return readRuntimeAdult();
}

/** Adds a discovered adult site (idempotent on id). */
export function addRuntimeAdultSite(site: AdultSite): void {
  const sites = readRuntimeAdult().filter((s) => s.id !== site.id);
  sites.push(site);
  writeRuntimeAdult(sites);
}

/** Removes a runtime-discovered adult site by id. */
export function removeRuntimeAdultSite(id: string): void {
  writeRuntimeAdult(readRuntimeAdult().filter((s) => s.id !== id));
}

/** Builds a site's URL for the given (optional) search query, or its base url. */
export function siteLink(site: AdultSite, query?: string): string {
  const q = query?.trim();
  if (q && site.searchUrl) {
    return site.searchUrl.replace("{q}", encodeURIComponent(q));
  }
  return site.url;
}

/**
 * Returns sites matching the given category or subcategory id. The virtual
 * "all" (or an empty/undefined id) returns every site. A top-level category
 * id matches every site whose subcategory belongs to that category; otherwise
 * a site matches if its `categories` array includes the id.
 */
export function filterSitesByCategory(
  sites: AdultSite[],
  categoryId?: string,
): AdultSite[] {
  if (!categoryId || categoryId === "all") return sites;
  const subIds = new Set(adultSubcategoriesOf(categoryId).map((s) => s.id));
  if (subIds.size > 0) {
    return sites.filter((site) => (site.categories ?? []).some((c) => subIds.has(c)));
  }
  return sites.filter((site) => (site.categories ?? []).includes(categoryId));
}

/** Returns only sites that can load real videos (kind "video" with a watchUrl). */
export function videoAdultSites(): AdultSite[] {
  return validAdultSites().filter((site) => site.kind === "video" && site.watchUrl);
}

const HTML_ESCAPE = /[.*+?^${}()|[\]\\]/g;

/**
 * Builds a regex that matches a site's watch-page URL and captures the video
 * id. The `watchUrl` template defines the shape: `{id}` becomes a capture
 * group, the rest is escaped. The optional scheme/host prefix lets it match
 * both absolute and relative hrefs. Pure — safe to use on the client.
 */
export function buildIdRegex(watchUrl: string): RegExp {
  const [before, after = ""] = watchUrl.split("{id}");
  const path = before.replace(/^https?:\/\/[^/]+/i, "");
  const escapedPath = path.replace(HTML_ESCAPE, "\\$&");
  const escapedAfter = after.replace(HTML_ESCAPE, "\\$&");
  const pattern = String.raw`(?:https?:\/\/[^/\s"'<>]+)?${escapedPath}([\w-]+)${escapedAfter}`;
  return new RegExp(pattern, "gi");
}

/** Normalised hostname of a site (www. stripped), for matching pasted URLs. */
function siteHostname(site: AdultSite): string {
  try {
    return new URL(site.url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * Resolves a pasted video-page URL to a playable MediaItem by matching it
 * against each configured video site's watchUrl. Used to play a video directly
 * from a link (works client-side, no server fetch needed for playback). The
 * URL's hostname must match the site's own domain.
 */
export function resolveVideoFromUrl(url: string): MediaItem | null {
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^www\./, "");
  for (const site of videoAdultSites()) {
    if (!site.watchUrl) continue;
    const siteHost = siteHostname(site);
    if (siteHost && host !== siteHost && !host.endsWith("." + siteHost)) continue;
    const re = buildIdRegex(site.watchUrl);
    const match = re.exec(trimmed);
    if (match?.[1]) {
      const videoId = match[1];
      return {
        id: `${site.id}:${videoId}`,
        platformId: site.id,
        title: `${site.name} video`,
        creator: site.name,
        url: site.watchUrl.replace("{id}", videoId),
        embedUrl: site.embedUrl?.replace("{id}", videoId),
        isLive: site.kind === "live",
        kind: site.kind === "live" ? "live" : "long",
      };
    }
  }
  return null;
}
