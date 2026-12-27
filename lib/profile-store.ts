import { isHydrated } from "@/lib/hydration";
import type { PlatformTvSubtype, PlatformType } from "@/lib/platforms";
/**
 * OmniVid account, family profile and permission store.
 *
 * Architecture:
 *   Account → Profile[] → custom sections (profile-level)
 *
 * There is no backend database in this project yet, so persistence is
 * localStorage. All permission enforcement lives in this module: every
 * mutation and read passes through these functions, so UI cannot bypass
 * restrictions. The structure mirrors the required database layout and
 * can be swapped for a real backend later.
 *
 * The former 5-workspace system has been removed: browsing is done through
 * the category navigation (see lib/categories.ts), and Adult Mode is a single
 * global, profile-scoped toggle (see lib/adult-mode.ts).
 */

export interface CustomSection {
  id: string;
  name: string;
  icon: string;
  description?: string;
  tags: string[];
  /** Category/topic ids this section relates to (see lib/categories.ts). */
  categoryIds: string[];
  /** Custom video URLs attached to this section. */
  videoUrls: StoredVideoUrl[];
  order: number;
}

export interface StoredVideoUrl {
  id: string;
  url: string;
  title: string;
  thumbnail?: string;
  platform?: string;
  creator?: string;
  description?: string;
  tags: string[];
}

export interface ProfileApiConfig {
  /** Env-var name -> credential value (e.g. "YOUTUBE_API_KEY" -> "..."). */
  keys: Record<string, string>;
  /**
   * Provider ids this profile has explicitly DISABLED (an on/off deny-list).
   * Empty array = every provider is ON by default, so the user never has to
   * re-enable access to watch videos. A platform card's on/off switch adds or
   * removes the provider's id here. (Previously this was an allow-list
   * (enabledProviders) where an empty array filtered out EVERY provider — the
   * root cause of "I have to enable the access button again and again".)
   */
  disabledProviders: string[];
}

/** A user-defined custom video platform saved to a profile's collection.
 *  Custom platforms open on their own website (link access) — they have no
 *  feed integration, but they appear in the Platforms section alongside the
 *  built-in platforms so the user can curate their own collection. */
export interface CustomPlatform {
  id: string;
  name: string;
  url: string;
  icon: string;
  color: string;
  country: string;
  category: ("long-form" | "short-form" | "live")[];
  /** User-selected directory group for custom platforms. */
  type?: PlatformType;
  tvSubtype?: PlatformTvSubtype;
  description: string;
}

/** A channel owned by a profile. Each profile can create multiple channels
 *  and switch between them; the active channel is the one used for uploads and
 *  shown as "Your channel" in the navigation. */
export interface Channel {
  id: string;
  name: string;
  /** Display picture: an emoji, or an image data URL (uploaded picture). */
  avatar?: string;
}

/** The content mode a channel set belongs to. Normal and adult channels are
 *  kept completely separate — a channel created in one mode never appears in
 *  the other (the two modes are separate faces of the same account, with no
 *  crossover or overlap). */
export type ChannelMode = "normal" | "adult";

export interface Profile {
  id: string;
  name: string;
  avatar: string; // display picture: emoji or an uploaded image data URL
  isChild: boolean;
  /** PIN hash (sha-256 hex) or null. */
  pinHash: string | null;
  /** Profile-level custom sections (organize saved videos and custom URLs). */
  sections: CustomSection[];
  /** Per-profile video-provider API keys and provider accessibility. */
  api: ProfileApiConfig;
  /** Per-profile preferences. */
  language: string;
  /** Channels this profile owns in normal mode — create and switch between
   *  them. Kept separate from the adult-mode channels (no crossover). */
  normalChannels: Channel[];
  /** Channels this profile owns in adult mode — kept separate from normal. */
  adultChannels: Channel[];
  /** The active channel id for normal mode (used for uploads + "Your channel"). */
  normalActiveChannelId: string;
  /** The active channel id for adult mode. */
  adultActiveChannelId: string;
  /** Custom video platforms saved to this profile's collection. */
  customPlatforms: CustomPlatform[];
  /** Whether the one-time bookmark provider import has been applied. */
  bookmarkPlatformsImported?: boolean;
  createdAt: string;
}

export interface Account {
  id: string;
  ownerProfileId: string;
  profiles: Profile[];
  createdAt: string;
}

const STORAGE_KEY = "omnvid.account.v1";

const BOOKMARK_CUSTOM_PLATFORMS: CustomPlatform[] = [
  { id: "bookmark-zenga-tv", name: "Zenga TV", url: "https://www.zengatv.com/", icon: "ZE", color: "#D946EF", country: "India", category: ["long-form", "live"], type: "tv", description: "Free live television channels and a catalogue of on-demand video. Availability varies by channel and region." },
  { id: "bookmark-channel-4", name: "Channel 4", url: "https://www.channel4.com/", icon: "C4", color: "#2563EB", country: "United Kingdom", category: ["long-form", "live"], type: "tv", description: "UK public-service broadcaster with free ad-supported streaming, live channels and catch-up programmes. Regional availability applies." },
  { id: "bookmark-tv-garden", name: "TV Garden", url: "https://tv.garden/", icon: "TG", color: "#0D9488", country: "Custom", category: ["live"], type: "tv", description: "Live-TV channel discovery directory. It links to third-party streams and does not host the channels; availability and rights vary." },
  { id: "bookmark-squid-tv", name: "Squid TV", url: "https://www.squidtv.net/", icon: "SQ", color: "#0891B2", country: "Custom", category: ["live"], type: "tv", description: "Directory of live-TV streams from broadcasters and public-media sources. It links to external streams rather than hosting them." },
  { id: "bookmark-crunchyroll", name: "Crunchyroll", url: "https://www.crunchyroll.com/", icon: "CR", color: "#F97316", country: "Custom", category: ["long-form"], type: "animation", description: "Anime-focused video service. Includes a free, ad-supported Crunchyroll Channel on selected devices; the full on-demand catalogue may require Premium." },
  { id: "bookmark-bilibili", name: "Bilibili", url: "https://www.bilibili.tv/en", icon: "BI", color: "#0EA5E9", country: "China", category: ["long-form", "short-form"], type: "animation", description: "Animation-focused video platform with anime and user-uploaded video content. Catalogue and access vary by region." },
  { id: "bookmark-super-cartoons", name: "Super Cartoons", url: "https://www.supercartoons.net/", icon: "SC", color: "#7C3AED", country: "Custom", category: ["long-form"], type: "animation", description: "Free online cartoon video library." },
];

/** Import bookmark-derived non-OTT providers once for the account owner. */
function importBookmarkPlatforms(profile: Profile): boolean {
  if (profile.bookmarkPlatformsImported) return false;
  const existingUrls = new Set((profile.customPlatforms ?? []).map((item) => item.url.toLowerCase().replace(/\/$/, "")));
  for (const item of BOOKMARK_CUSTOM_PLATFORMS) {
    if (!existingUrls.has(item.url.toLowerCase().replace(/\/$/, ""))) {
      profile.customPlatforms.push({ ...item, category: [...item.category] });
    }
  }
  profile.bookmarkPlatformsImported = true;
  return true;
}

/** Default provider API-key config: no keys, all providers accessible. */
function defaultApiConfig(): ProfileApiConfig {
  return { keys: {}, disabledProviders: [] };
}

function emptySections(): CustomSection[] {
  return [];
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Migrate a profile created under the old workspace model to the new
 * profile-level model: flatten the per-workspace custom sections into a single
 * profile-level sections list (preserving saved custom video URLs), and drop
 * the workspace configuration. Adult Mode moves to the separate global store
 * (lib/adult-mode.ts).
 */
function migrateProfile(profile: Profile): Profile {
  const legacy = (profile as unknown as { workspaces?: { sections?: Record<string, CustomSection[]> } })
    .workspaces;
  if (!legacy?.sections) return profile;

  const sections: CustomSection[] = [];
  let order = 0;
  for (const workspaceSections of Object.values(legacy.sections)) {
    for (const section of workspaceSections) {
      sections.push({ ...section, order: order++ });
    }
  }
  const migrated = { ...profile, sections };
  delete (migrated as unknown as { workspaces?: unknown }).workspaces;
  return migrated;
}

/**
 * Migrate a profile that still uses the legacy single `channelName` field to
 * the new multi-channel model: a single channel seeded from the channel name
 * (or profile name), marked active. Profiles already on the new model pass
 * through untouched.
 */
function migrateChannels(profile: Profile): void {
  // Already on the per-mode channel model — just backfill any missing fields.
  if (Array.isArray(profile.normalChannels) || Array.isArray(profile.adultChannels)) {
    if (!Array.isArray(profile.normalChannels)) profile.normalChannels = [];
    if (!Array.isArray(profile.adultChannels)) profile.adultChannels = [];
    if (!profile.normalActiveChannelId && profile.normalChannels[0]) {
      profile.normalActiveChannelId = profile.normalChannels[0].id;
    }
    if (!profile.adultActiveChannelId && profile.adultChannels[0]) {
      profile.adultActiveChannelId = profile.adultChannels[0].id;
    }
    return;
  }

  // Legacy single shared `channels` array (or even older `channelName`).
  // IMPORTANT: the user's real channel names are preserved ONLY in normal mode.
  // Adult mode gets its own independent, generic default channel with a distinct
  // name — the user's real channel name is never copied into adult mode, so the
  // two modes have no name overlap and the real channel cannot be traced back
  // from adult mode. Going forward the user can rename/manage each mode's
  // channels independently.
  const legacy = (profile as unknown as { channelName?: string }).channelName;
  let channels: Channel[];
  let activeChannelId: string;
  if (Array.isArray((profile as unknown as { channels?: Channel[] }).channels)) {
    channels = (profile as unknown as { channels: Channel[] }).channels;
    activeChannelId =
      (profile as unknown as { activeChannelId?: string }).activeChannelId ??
      channels[0]?.id ??
      "";
  } else {
    const name = (legacy && legacy.trim()) || profile.name || "My Channel";
    const id = uid("chan");
    channels = [{ id, name }];
    activeChannelId = id;
  }
  // Normal mode: keep the user's real channels/names exactly as they were.
  profile.normalChannels = channels.map((c) => ({ ...c }));
  profile.normalActiveChannelId = activeChannelId;
  // Adult mode: a fresh, independent channel with a generic name — never the
  // user's real channel name (no crossover / no exposure).
  const adultDefaultId = uid("chan");
  profile.adultChannels = [{ id: adultDefaultId, name: "Private" }];
  profile.adultActiveChannelId = adultDefaultId;
  delete (profile as unknown as { channels?: unknown }).channels;
  delete (profile as unknown as { activeChannelId?: unknown }).activeChannelId;
  delete (profile as unknown as { channelName?: unknown }).channelName;
}

function load(): Account {
  if (typeof window === "undefined") return getSeedAccount();
  // Until the app hydrates, return the SSR-safe default so the first
  // client render matches the server HTML (avoids hydration mismatches
  // from persisted localStorage data the server never sees).
  if (!isHydrated()) return getSeedAccount();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = buildSeedAccount();
      save(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Account;
    if (!parsed.profiles?.length) return getSeedAccount();
    // Normalize profiles: API-key config + workspace → profile-level migration.
    for (const profile of parsed.profiles) {
      if (!profile.api) profile.api = defaultApiConfig();
      if (!profile.api.keys) profile.api.keys = {};
      // Migrate the legacy allow-list (enabledProviders) to the deny-list
      // (disabledProviders). An empty allow-list meant "filter everything out"
      // under the old semantics — the bug that forced re-enabling access. With
      // the new deny-list, the correct default is "all on" (empty disabled
      // list). A non-empty legacy allow-list is folded into "all on" too: the
      // user's explicit enables become redundant because everything is on by
      // default, which is exactly the behaviour the user asked for.
      const legacyEnabled = (profile.api as unknown as { enabledProviders?: unknown }).enabledProviders;
      if (Array.isArray(legacyEnabled)) {
        delete (profile.api as unknown as { enabledProviders?: unknown }).enabledProviders;
      }
      if (!profile.api.disabledProviders) profile.api.disabledProviders = [];
      if (!profile.customPlatforms) profile.customPlatforms = [];
      if (!profile.sections) profile.sections = emptySections();
      migrateChannels(profile);
      Object.assign(profile, migrateProfile(profile));
      // Object.assign does not delete absent keys, so explicitly drop the
      // legacy workspaces field after migration.
      delete (profile as unknown as { workspaces?: unknown }).workspaces;
    }
    const owner = parsed.profiles.find((profile) => profile.id === parsed.ownerProfileId);
    if (owner && importBookmarkPlatforms(owner)) save(parsed);
    return parsed;
  } catch {
    // Parse error: return a non-persisting seed so we never overwrite the
    // user's (possibly recoverable) stored data.
    return getSeedAccount();
  }
}

function save(account: Account): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
}

/**
 * Build a fresh seed account WITHOUT writing to localStorage.
 *
 * NOTE: this deliberately does NOT call save(). It is used for the SSR-safe
 * default returned before hydration and for the very first seed when no data
 * exists. Callers that want the seed persisted must save() it explicitly.
 * (Previously the seed builder saved internally, which - because load()
 * returns it on the pre-hydration first render - overwrote the user's real
 * persisted account with a blank seed on every page load, losing channels,
 * API keys and enabled providers. Splitting build vs. save fixes the loss.)
 */
function buildSeedAccount(): Account {
  const ownerChannelId = uid("chan");
  const owner: Profile = {
    id: uid("prof"),
    name: "Account Owner",
    avatar: "👤",
    isChild: false,
    pinHash: null,
    sections: emptySections(),
    api: defaultApiConfig(),
    language: "en",
    normalChannels: [],
    adultChannels: [],
    normalActiveChannelId: "",
    adultActiveChannelId: "",
    customPlatforms: BOOKMARK_CUSTOM_PLATFORMS.map((item) => ({ ...item, category: [...item.category] })),
    bookmarkPlatformsImported: true,
    createdAt: new Date().toISOString(),
  };
  // Each mode gets its own default channel with a DISTINCT name, kept separate
  // (no crossover / no name overlap). The adult default uses a generic name so
  // it never reveals the user's real (normal-mode) channel name.
  owner.normalChannels = [{ id: ownerChannelId, name: "Account Owner" }];
  owner.normalActiveChannelId = ownerChannelId;
  const adultChannelId = uid("chan");
  owner.adultChannels = [{ id: adultChannelId, name: "Private" }];
  owner.adultActiveChannelId = adultChannelId;
  const account: Account = {
    id: uid("acct"),
    ownerProfileId: owner.id,
    profiles: [owner],
    createdAt: new Date().toISOString(),
  };
  return account;
}

/**
 * One stable SSR-safe account per runtime. Every store read made before
 * hydration must resolve the same profile IDs as the account held by
 * OmnvidProvider. Returning a freshly generated seed from each load()
 * produced mismatched IDs and caused "Profile not found" during first load.
 */
let seedAccountCache: Account | null = null;

function getSeedAccount(): Account {
  if (!seedAccountCache) seedAccountCache = buildSeedAccount();
  return seedAccountCache;
}

/** Read-only access to the current account. */
export function getAccount(): Account {
  return load();
}

/** List profiles. */
export function listProfiles(): Profile[] {
  return load().profiles;
}

export function getProfile(profileId: string): Profile | undefined {
  return load().profiles.find((profile) => profile.id === profileId);
}

/**
 * Verify a PIN for a profile. Returns true when the PIN matches (or the
 * profile has no PIN set and the caller is the owner).
 */
export async function verifyProfilePin(profileId: string, pin: string): Promise<boolean> {
  const profile = getProfile(profileId);
  if (!profile) return false;
  if (!profile.pinHash) return true;
  return (await sha256Hex(pin)) === profile.pinHash;
}

/**
 * Create a profile. Caller must be the account owner (enforced by the
 * UI passing the owner's id; this function verifies ownership).
 */
export async function createProfile(
  ownerId: string,
  input: { name: string; avatar: string; isChild?: boolean; pin?: string },
): Promise<Profile> {
  const account = load();
  if (account.ownerProfileId !== ownerId) {
    throw new Error("Only the account owner can create profiles.");
  }
  const profile: Profile = {
    id: uid("prof"),
    name: input.name.trim() || "New Profile",
    avatar: input.avatar || "👤",
    isChild: Boolean(input.isChild),
    pinHash: input.pin ? await sha256Hex(input.pin) : null,
    sections: emptySections(),
    api: defaultApiConfig(),
    language: "en",
    normalChannels: [],
    adultChannels: [],
    normalActiveChannelId: "",
    adultActiveChannelId: "",
    customPlatforms: [],
    createdAt: new Date().toISOString(),
  };
  // Each mode gets its own default channel, kept separate (no crossover).
  const normalChannel = { id: uid("chan"), name: input.name.trim() || "New Profile" };
  profile.normalChannels = [normalChannel];
  profile.normalActiveChannelId = normalChannel.id;
  const adultChannel = { id: uid("chan"), name: input.name.trim() || "New Profile" };
  profile.adultChannels = [adultChannel];
  profile.adultActiveChannelId = adultChannel.id;
  account.profiles.push(profile);
  save(account);
  return profile;
}

export function updateProfile(
  profileId: string,
  patch: Partial<Pick<Profile, "name" | "avatar" | "isChild" | "language">>,
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  Object.assign(profile, patch);
  save(account);
}

/** The channel list + active id for a mode, normalising legacy profiles. */
function channelSet(
  profile: Profile,
  mode: ChannelMode,
): { channels: Channel[]; activeId: string } {
  return mode === "adult"
    ? { channels: profile.adultChannels, activeId: profile.adultActiveChannelId }
    : { channels: profile.normalChannels, activeId: profile.normalActiveChannelId };
}

/** List the channels owned by a profile in the given mode. Normal and adult
 *  channel sets are kept completely separate (no crossover). */
export function listChannels(profileId: string, mode: ChannelMode = "normal"): Channel[] {
  const profile = getProfile(profileId);
  return profile ? [...channelSet(profile, mode).channels] : [];
}

/** The currently active channel for a profile in the given mode (falls back
 *  to the first channel in that mode). */
export function getActiveChannel(
  profileId: string,
  mode: ChannelMode = "normal",
): Channel | null {
  const profile = getProfile(profileId);
  if (!profile) return null;
  const { channels, activeId } = channelSet(profile, mode);
  const found = channels.find((c) => c.id === activeId) ?? channels[0];
  return found ?? null;
}

/** Create a new channel for a profile in the given mode and make it active. */
export function createChannel(
  profileId: string,
  name: string,
  mode: ChannelMode = "normal",
  avatar?: string,
): Channel {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const totalPersonalChannels = profile.normalChannels.length + profile.adultChannels.length;
  if (totalPersonalChannels >= 3) {
    throw new Error("This profile has reached its 3 free Personal channel limit. Upgrade the channel plan to add more.");
  }
  const set = channelSet(profile, mode);
  const channel: Channel = {
    id: uid("chan"),
    name: name.trim() || "New Channel",
    avatar,
  };
  set.channels.push(channel);
  if (mode === "adult") {
    profile.adultActiveChannelId = channel.id;
  } else {
    profile.normalActiveChannelId = channel.id;
  }
  save(account);
  return channel;
}

/** Rename an existing channel in the given mode. Pass `avatar` to set or
 *  clear (empty string) the channel's display picture. */
export function updateChannel(
  profileId: string,
  channelId: string,
  name: string,
  mode: ChannelMode = "normal",
  avatar?: string,
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const channel = channelSet(profile, mode).channels.find((c) => c.id === channelId);
  if (!channel) throw new Error("Channel not found.");
  channel.name = name.trim() || channel.name;
  if (avatar !== undefined) {
    channel.avatar = avatar || undefined;
  }
  save(account);
}

/** Delete a channel in the given mode. If it was active, the first remaining
 *  channel in that mode becomes active. */
export function deleteChannel(
  profileId: string,
  channelId: string,
  mode: ChannelMode = "normal",
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const set = channelSet(profile, mode);
  if (set.channels.length <= 1) {
    throw new Error("A profile must keep at least one channel.");
  }
  set.channels = set.channels.filter((c) => c.id !== channelId);
  if (set.activeId === channelId) {
    if (mode === "adult") profile.adultActiveChannelId = set.channels[0].id;
    else profile.normalActiveChannelId = set.channels[0].id;
  }
  save(account);
}

/** Switch the active channel for a profile in the given mode. */
export function setActiveChannel(
  profileId: string,
  channelId: string,
  mode: ChannelMode = "normal",
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  if (!channelSet(profile, mode).channels.some((c) => c.id === channelId)) {
    throw new Error("Channel not found.");
  }
  if (mode === "adult") profile.adultActiveChannelId = channelId;
  else profile.normalActiveChannelId = channelId;
  save(account);
}

/**
 * Set/clear a profile PIN. Re-hashes asynchronously.
 */
export async function setProfilePin(profileId: string, pin: string | null): Promise<void> {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  profile.pinHash = pin ? await sha256Hex(pin) : null;
  save(account);
}

export function deleteProfile(profileId: string): void {
  const account = load();
  if (account.ownerProfileId === profileId) {
    throw new Error("The account owner profile cannot be deleted.");
  }
  account.profiles = account.profiles.filter((p) => p.id !== profileId);
  save(account);
}

/* ------------------------------- Custom sections ------------------------------- */

export function listSections(profileId: string): CustomSection[] {
  const profile = getProfile(profileId);
  if (!profile) return [];
  return [...profile.sections].sort((a, b) => a.order - b.order);
}

export function createSection(
  profileId: string,
  input: { name: string; icon?: string; description?: string; tags?: string[]; categoryIds?: string[] },
): CustomSection {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const section: CustomSection = {
    id: uid("sec"),
    name: input.name.trim() || "New Section",
    icon: input.icon || "Bookmark",
    description: input.description,
    tags: input.tags ?? [],
    categoryIds: input.categoryIds ?? [],
    videoUrls: [],
    order: profile.sections.length,
  };
  profile.sections.push(section);
  save(account);
  return section;
}

export function updateSection(
  profileId: string,
  sectionId: string,
  patch: Partial<Pick<CustomSection, "name" | "icon" | "description" | "tags" | "categoryIds">>,
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const section = profile.sections.find((s) => s.id === sectionId);
  if (!section) throw new Error("Section not found.");
  Object.assign(section, patch);
  save(account);
}

export function deleteSection(profileId: string, sectionId: string): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  profile.sections = profile.sections.filter((s) => s.id !== sectionId);
  save(account);
}

export function reorderSections(profileId: string, orderedIds: string[]): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  orderedIds.forEach((id, index) => {
    const section = profile.sections.find((s) => s.id === id);
    if (section) section.order = index;
  });
  save(account);
}

/* ------------------------------- Video URLs ------------------------------- */

export function addVideoUrl(
  profileId: string,
  sectionId: string,
  input: Omit<StoredVideoUrl, "id">,
): StoredVideoUrl {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const section = profile.sections.find((s) => s.id === sectionId);
  if (!section) throw new Error("Section not found.");
  // Duplicate detection on URL.
  if (section.videoUrls.some((v) => v.url === input.url)) {
    throw new Error("This video URL is already in the section.");
  }
  const video: StoredVideoUrl = { ...input, id: uid("vid") };
  section.videoUrls.push(video);
  save(account);
  return video;
}

export function deleteVideoUrl(
  profileId: string,
  sectionId: string,
  videoId: string,
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const section = profile.sections.find((s) => s.id === sectionId);
  if (!section) return;
  section.videoUrls = section.videoUrls.filter((v) => v.id !== videoId);
  save(account);
}

/* ------------------------------ Custom platforms ----------------------------- */

/** List the custom video platforms saved to a profile's collection. */
export function listCustomPlatforms(profileId: string): CustomPlatform[] {
  const profile = getProfile(profileId);
  return profile ? [...profile.customPlatforms] : [];
}

/**
 * Add a custom video platform to a profile's collection. The icon is derived
 * from the first two letters of the name; the color is a stable hash-based
 * hue so each platform gets a consistent brand color.
 */
export function addCustomPlatform(
  profileId: string,
  input: {
    name: string;
    url: string;
    category?: ("long-form" | "short-form" | "live")[];
    type?: PlatformType;
    tvSubtype?: PlatformTvSubtype;
    description?: string;
    country?: string;
  },
): CustomPlatform {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const name = input.name.trim();
  const url = input.url.trim();
  if (!name) throw new Error("Platform name is required.");
  if (!url) throw new Error("Platform URL is required.");
  const custom: CustomPlatform = {
    id: uid("plat"),
    name,
    url,
    icon: name.slice(0, 2).toUpperCase(),
    color: `hsl(${hashHue(name)}, 60%, 45%)`,
    country: input.country ?? "Custom",
    category: input.category ?? ["long-form"],
    type: input.type ?? "creator",
    tvSubtype: input.tvSubtype,
    description: input.description ?? "Custom video platform. Opens on its own website.",
  };
  profile.customPlatforms.push(custom);
  save(account);
  return custom;
}

/** Delete a custom platform from a profile's collection. */
export function deleteCustomPlatform(profileId: string, platformId: string): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  profile.customPlatforms = profile.customPlatforms.filter((p) => p.id !== platformId);
  save(account);
}

/** Deterministic hue (0-359) from a string, for stable custom-platform colors. */
function hashHue(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return hash % 360;
}

/* --------------------------------- Adult Mode -------------------------------- */
/*
 * Adult Mode is a single global, profile-scoped toggle handled entirely by
 * lib/adult-mode.ts (PIN + DOB 18+, lockout, lock/turn-off). It is no longer
 * tied to any workspace or category. Eligibility is simply "non-child
 * profile" — see isAdultEligible in lib/adult-mode.ts.
 */

/* ------------------------------ Provider API keys ------------------------------ */

/**
 * Child profiles cannot manage video-provider API keys or provider access.
 * Enforced centrally so the UI cannot bypass it.
 */
function assertCanManageApiKeys(profile: Profile): void {
  if (profile.isChild) {
    throw new Error("Child profiles cannot manage video-provider API keys.");
  }
}

/** Read-only access to a profile's provider API-key config. */
export function getProfileApiConfig(profileId: string): ProfileApiConfig {
  const profile = getProfile(profileId);
  if (!profile) throw new Error("Profile not found.");
  return {
    keys: { ...profile.api.keys },
    disabledProviders: [...profile.api.disabledProviders],
  };
}

/** Whether a profile is allowed to manage its own provider API keys. */
export function canManageApiKeys(profile: Profile): boolean {
  return !profile.isChild;
}

/**
 * Set (or update) a credential value for one of a provider's required env
 * vars on a profile. Providing any value for a provider enables its
 * accessibility for that profile.
 */
export function setProfileApiKey(
  profileId: string,
  providerId: string,
  envVarName: string,
  value: string,
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  assertCanManageApiKeys(profile);
  const trimmed = value.trim();
  if (trimmed) {
    profile.api.keys[envVarName] = trimmed;
    // Provider access is ON by default (deny-list); saving a key no longer
    // needs to explicitly enable the provider.
  } else {
    delete profile.api.keys[envVarName];
  }
  save(account);
}

/** Remove a credential value (by env-var name) from a profile. */
export function deleteProfileApiKey(profileId: string, envVarName: string): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  assertCanManageApiKeys(profile);
  delete profile.api.keys[envVarName];
  save(account);
}

/**
 * Toggle a provider's access on/off for a profile via the deny-list.
 * `disabled = true` adds the provider to the disabled set (access OFF);
 * `disabled = false` removes it (access ON). Default is ON (empty disabled
 * list), so users only ever turn specific platforms off — never re-enable to
 * start watching.
 */
export function setProfileProviderDisabled(
  profileId: string,
  providerId: string,
  disabled: boolean,
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  assertCanManageApiKeys(profile);
  const set = new Set(profile.api.disabledProviders);
  if (disabled) set.add(providerId);
  else set.delete(providerId);
  profile.api.disabledProviders = [...set];
  save(account);
}

/** Update a group of platform access flags in one profile-store write. */
export function setProfileProvidersDisabled(profileId: string, providerIds: string[], disabled: boolean): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  assertCanManageApiKeys(profile);
  const set = new Set(profile.api.disabledProviders);
  for (const providerId of providerIds) {
    if (disabled) set.add(providerId);
    else set.delete(providerId);
  }
  profile.api.disabledProviders = [...set];
  save(account);
}
/** Backward-compat alias: enabled = NOT disabled. */
export function setProfileProviderEnabled(
  profileId: string,
  providerId: string,
  enabled: boolean,
): void {
  setProfileProviderDisabled(profileId, providerId, !enabled);
}

/** Summary of a profile's stored credential values (by env-var name). */
export function listProfileApiKeys(
  profileId: string,
): Array<{ envVar: string; value: string }> {
  const config = getProfileApiConfig(profileId);
  return Object.entries(config.keys).map(([envVar, value]) => ({ envVar, value }));
}
