/**
 * SEPARATE ADULT MODE — SITE LIST (user-managed).
 *
 * These sites only appear once Adult Mode is enabled AND unlocked for an
 * eligible (non-child) profile with a valid 18+ date of birth and PIN. Sites
 * open as links on their own websites — they never appear in OmniVid's feeds
 * or search.
 *
 * Each entry: { id, name, url, searchUrl?, categories? }
 *   - url must start with https://
 *   - searchUrl is optional; if present must also be https:// and contain {q}
 *   - categories: one main category (general-video, studios, creators, cams,
 *     bdsm, stories, audio, education) plus any tags (incest, family, milf)
 *
 * To add/edit sites, edit the ADULT_SITES array below.
 */
export interface AdultSite {
  id: string;
  name: string;
  url: string;
  searchUrl?: string;
  /** Category ids from `ADULT_CATEGORIES` (excluding the virtual "all"). */
  categories?: string[];
}

export const ADULT_SITES: AdultSite[] = [
  { id: "pornhub", name: "Pornhub", url: "https://www.pornhub.com", categories: ["general-video"] },
  { id: "xvideos", name: "XVideos", url: "https://www.xvideos.com", categories: ["general-video"] },
  { id: "xnxx", name: "XNXX", url: "https://www.xnxx.com", categories: ["general-video"] },
  { id: "xhamster", name: "XHamster", url: "https://xhamster.com", categories: ["general-video"] },
  { id: "redtube", name: "RedTube", url: "https://www.redtube.com", categories: ["general-video"] },
  { id: "youporn", name: "YouPorn", url: "https://www.youporn.com", categories: ["general-video"] },
  { id: "eporner", name: "EPorner", url: "https://www.eporner.com", categories: ["general-video"] },
  { id: "spankbang", name: "SpankBang", url: "https://spankbang.com", categories: ["general-video"] },
  { id: "tnaflix", name: "TNAFlix", url: "https://www.tnaflix.com", categories: ["general-video"] },
  { id: "porn300", name: "Porn300", url: "https://www.porn300.com", categories: ["general-video"] },
  { id: "beeg", name: "Beeg", url: "https://beeg.com", categories: ["general-video"] },
  { id: "tube8", name: "Tube8", url: "https://www.tube8.com", categories: ["general-video"] },
  { id: "pornone", name: "PornOne", url: "https://pornone.com", categories: ["general-video"] },
  { id: "hqporner", name: "HQPorner", url: "https://hqporner.com", categories: ["general-video"] },
  { id: "erome", name: "Erome", url: "https://www.erome.com", categories: ["general-video"] },
  { id: "brazzers", name: "Brazzers", url: "https://www.brazzers.com", categories: ["studios"] },
  { id: "evil-angel", name: "Evil Angel", url: "https://www.evilangel.com", categories: ["studios"] },
  { id: "vixen", name: "Vixen", url: "https://www.vixen.com", categories: ["studios"] },
  { id: "bellesa", name: "Bellesa", url: "https://www.bellesa.co", categories: ["studios"] },
  { id: "adult-time", name: "Adult Time", url: "https://www.adulttime.com", categories: ["studios"] },
  { id: "bangbros", name: "BangBros", url: "https://bangbros.com", categories: ["studios"] },
  { id: "reality-kings", name: "Reality Kings", url: "https://www.realitykings.com", categories: ["studios"] },
  { id: "pure-taboo", name: "Pure Taboo", url: "https://www.puretaboo.com", categories: ["studios"] },
  { id: "tushy", name: "Tushy", url: "https://www.tushy.com", categories: ["studios"] },
  { id: "deeper", name: "Deeper", url: "https://deeper.com", categories: ["studios"] },
  { id: "blacked", name: "Blacked", url: "https://www.blacked.com", categories: ["studios"] },
  { id: "girlsway", name: "Girlsway", url: "https://www.girlsway.com", categories: ["studios"] },
  { id: "team-skeet", name: "Team Skeet", url: "https://teamskeet.com", categories: ["studios"] },
  { id: "naughty-america", name: "Naughty America", url: "https://www.naughtyamerica.com", categories: ["studios"] },
  { id: "digital-playground", name: "Digital Playground", url: "https://www.digitalplayground.com", categories: ["studios"] },
  { id: "private", name: "Private", url: "https://www.private.com", categories: ["studios"] },
  { id: "onlyfans", name: "OnlyFans", url: "https://onlyfans.com", categories: ["creators"] },
  { id: "fansly", name: "Fansly", url: "https://fansly.com", categories: ["creators"] },
  { id: "manyvids", name: "ManyVids", url: "https://www.manyvids.com", categories: ["creators"] },
  { id: "clips4sale", name: "Clips4Sale", url: "https://www.clips4sale.com", categories: ["bdsm", "creators"] },
  { id: "loyalfans", name: "LoyalFans", url: "https://www.loyalfans.com", categories: ["creators"] },
  { id: "fancentro", name: "FanCentro", url: "https://fancentro.com", categories: ["creators"] },
  { id: "justfor-fans", name: "JustFor.fans", url: "https://justfor.fans", categories: ["creators"] },
  { id: "fanvue", name: "Fanvue", url: "https://www.fanvue.com", categories: ["creators"] },
  { id: "mym", name: "MYM", url: "https://mym.fans", categories: ["creators"] },
  { id: "admireme", name: "AdmireMe", url: "https://admireme.vip", categories: ["creators"] },
  { id: "iwantclips", name: "iWantClips", url: "https://iwantclips.com", categories: ["creators"] },
  { id: "passes", name: "Passes", url: "https://passes.com", categories: ["creators"] },
  { id: "chaturbate", name: "Chaturbate", url: "https://chaturbate.com", categories: ["cams"] },
  { id: "stripchat", name: "Stripchat", url: "https://stripchat.com", categories: ["cams"] },
  { id: "livejasmin", name: "LiveJasmin", url: "https://www.livejasmin.com", categories: ["cams"] },
  { id: "camsoda", name: "CamSoda", url: "https://www.camsoda.com", categories: ["cams"] },
  { id: "bongacams", name: "BongaCams", url: "https://bongacams.com", categories: ["cams"] },
  { id: "myfreecams", name: "MyFreeCams", url: "https://www.myfreecams.com", categories: ["cams"] },
  { id: "cam4", name: "CAM4", url: "https://www.cam4.com", categories: ["cams"] },
  { id: "flirt4free", name: "Flirt4Free", url: "https://www.flirt4free.com", categories: ["cams"] },
  { id: "streamate", name: "Streamate", url: "https://www.streamate.com", categories: ["cams"] },
  { id: "jerkmate", name: "Jerkmate", url: "https://jerkmate.com", categories: ["cams"] },
  { id: "imlive", name: "ImLive", url: "https://www.imlive.com", categories: ["cams"] },
  { id: "xlovecam", name: "XLoveCam", url: "https://www.xlovecam.com", categories: ["cams"] },
  { id: "sextpanther", name: "SextPanther", url: "https://sextpanther.com", categories: ["cams"] },
  { id: "niteflirt", name: "NiteFlirt", url: "https://www.niteflirt.com", categories: ["cams"] },
  { id: "kink-com", name: "Kink.com", url: "https://www.kink.com", categories: ["bdsm"] },
  { id: "fetlife", name: "FetLife", url: "https://fetlife.com", categories: ["bdsm"] },
  { id: "alt-com", name: "Alt.com", url: "https://www.alt.com", categories: ["bdsm"] },
  { id: "femdom-empire", name: "Femdom Empire", url: "https://femdomempire.com", categories: ["bdsm"] },
  { id: "bound-gods", name: "Bound Gods", url: "https://www.boundgods.com", categories: ["bdsm"] },
  { id: "house-of-gord", name: "House of Gord", url: "https://houseofgord.com", categories: ["bdsm"] },
  { id: "bondage-com", name: "Bondage.com", url: "https://www.bondage.com", categories: ["bdsm"] },
  { id: "pascalssubsluts", name: "PascalsSubSluts", url: "https://pascalssubsluts.com", categories: ["bdsm"] },
  { id: "loveherfeet", name: "LoveHerFeet", url: "https://loveherfeet.com", categories: ["bdsm"] },
  { id: "thebestfetishsites", name: "TheBestFetishSites", url: "https://thebestfetishsites.com", categories: ["bdsm"] },
  { id: "literotica", name: "Literotica", url: "https://www.literotica.com", categories: ["stories"] },
  { id: "lush-stories", name: "Lush Stories", url: "https://www.lushstories.com", categories: ["stories"] },
  { id: "archive-of-our-own", name: "Archive of Our Own", url: "https://archiveofourown.org", categories: ["stories"] },
  { id: "nifty-archive", name: "Nifty Archive", url: "https://www.nifty.org", categories: ["stories"] },
  { id: "kristen-archives", name: "Kristen Archives", url: "https://www.kristen-archives.com", categories: ["stories"] },
  { id: "storiesonline", name: "StoriesOnline", url: "https://storiesonline.net", categories: ["stories"] },
  { id: "bdsm-cafe", name: "BDSM Cafe", url: "https://www.bdsmcafe.com", categories: ["stories"] },
  { id: "mcstories", name: "MCStories", url: "https://mcstories.com", categories: ["stories"] },
  { id: "asstr", name: "ASSTR", url: "https://asstr.org", categories: ["stories"] },
  { id: "bellesa-stories", name: "Bellesa Stories", url: "https://www.bellesa.co", categories: ["stories"] },
  { id: "smutlib", name: "SmutLib", url: "https://smutlib.com", categories: ["stories"] },
  { id: "quinn", name: "Quinn", url: "https://www.tryquinn.com", categories: ["audio"] },
  { id: "dipsea", name: "Dipsea", url: "https://www.dipsea.com", categories: ["audio"] },
  { id: "bloom-stories", name: "Bloom Stories", url: "https://www.bloomstories.com", categories: ["audio"] },
  { id: "audiodesires", name: "Audiodesires", url: "https://audiodesires.com", categories: ["audio"] },
  { id: "ferly", name: "Ferly", url: "https://weareferly.com", categories: ["audio"] },
  { id: "bellesa-audio", name: "Bellesa Audio", url: "https://www.bellesa.co", categories: ["audio"] },
  { id: "r-gonewildaudio", name: "r/GoneWildAudio", url: "https://www.reddit.com/r/gonewildaudio/", categories: ["audio"] },
  { id: "soundgasm", name: "Soundgasm", url: "https://soundgasm.net", categories: ["audio"] },
  { id: "literotica-audio", name: "Literotica Audio", url: "https://www.literotica.com", categories: ["audio"] },
  { id: "planned-parenthood", name: "Planned Parenthood", url: "https://www.plannedparenthood.org", categories: ["education"] },
  { id: "scarleteen", name: "Scarleteen", url: "https://www.scarleteen.com", categories: ["education"] },
  { id: "bedsider", name: "Bedsider", url: "https://www.bedsider.org", categories: ["education"] },
  { id: "sex-etc", name: "Sex, Etc.", url: "https://sexetc.org", categories: ["education"] },
  { id: "amaze", name: "AMAZE", url: "https://amaze.org", categories: ["education"] },
  { id: "go-ask-alice", name: "Go Ask Alice!", url: "https://goaskalice.columbia.edu", categories: ["education"] },
  { id: "i-wanna-know", name: "I Wanna Know", url: "https://www.iwannaknow.org", categories: ["education"] },
  { id: "power-to-decide", name: "Power to Decide", url: "https://powertodecide.org", categories: ["education"] },
  { id: "guerrilla-sex-ed", name: "Guerrilla Sex Ed", url: "https://guerrillasexed.org", categories: ["education"] },
  { id: "sex-positive-families", name: "Sex Positive Families", url: "https://sexpositivefamilies.com", categories: ["education"] },
  { id: "kinsey-institute", name: "Kinsey Institute", url: "https://kinseyinstitute.org", categories: ["education"] },
];

/** Returns only well-formed site entries (https URLs, valid searchUrl). */
export function validAdultSites(): AdultSite[] {
  return ADULT_SITES.filter(
    (site) =>
      /^https:\/\//i.test(site.url) &&
      (!site.searchUrl ||
        (/^https:\/\//i.test(site.searchUrl) && site.searchUrl.includes("{q}"))),
  );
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
 * Returns sites matching the given category id. The virtual "all" (or an
 * empty/undefined id) returns every site; otherwise a site matches if its
 * `categories` array includes the id.
 */
export function filterSitesByCategory(
  sites: AdultSite[],
  categoryId?: string,
): AdultSite[] {
  if (!categoryId || categoryId === "all") return sites;
  return sites.filter((site) => (site.categories ?? []).includes(categoryId));
}
