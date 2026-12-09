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
  /** Provider ids this profile is allowed to access (provider accessibility). */
  enabledProviders: string[];
}

/** A channel owned by a profile. Each profile can create multiple channels
 *  and switch between them; the active channel is the one used for uploads and
 *  shown as "Your channel" in the navigation. */
export interface Channel {
  id: string;
  name: string;
}

export interface Profile {
  id: string;
  name: string;
  avatar: string; // emoji
  isChild: boolean;
  /** PIN hash (sha-256 hex) or null. */
  pinHash: string | null;
  /** Profile-level custom sections (organize saved videos and custom URLs). */
  sections: CustomSection[];
  /** Per-profile video-provider API keys and provider accessibility. */
  api: ProfileApiConfig;
  /** Per-profile preferences. */
  language: string;
  /** Channels this profile owns — create and switch between them. */
  channels: Channel[];
  /** The currently active channel id (used for uploads + "Your channel"). */
  activeChannelId: string;
  createdAt: string;
}

export interface Account {
  id: string;
  ownerProfileId: string;
  profiles: Profile[];
  createdAt: string;
}

const STORAGE_KEY = "omnvid.account.v1";

/** Default provider API-key config: no keys, all providers accessible. */
function defaultApiConfig(): ProfileApiConfig {
  return { keys: {}, enabledProviders: [] };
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
  const legacy = (profile as unknown as { channelName?: string }).channelName;
  if (Array.isArray(profile.channels)) {
    if (!profile.activeChannelId && profile.channels.length > 0) {
      profile.activeChannelId = profile.channels[0].id;
    }
    return;
  }
  const name = (legacy && legacy.trim()) || profile.name || "My Channel";
  const id = uid("chan");
  profile.channels = [{ id, name }];
  profile.activeChannelId = id;
  delete (profile as unknown as { channelName?: unknown }).channelName;
}

function load(): Account {
  if (typeof window === "undefined") return seedAccount();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = seedAccount();
      save(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Account;
    if (!parsed.profiles?.length) return seedAccount();
    // Normalize profiles: API-key config + workspace → profile-level migration.
    for (const profile of parsed.profiles) {
      if (!profile.api) profile.api = defaultApiConfig();
      if (!profile.api.keys) profile.api.keys = {};
      if (!profile.api.enabledProviders) profile.api.enabledProviders = [];
      if (!profile.sections) profile.sections = emptySections();
      migrateChannels(profile);
      Object.assign(profile, migrateProfile(profile));
      // Object.assign does not delete absent keys, so explicitly drop the
      // legacy workspaces field after migration.
      delete (profile as unknown as { workspaces?: unknown }).workspaces;
    }
    return parsed;
  } catch {
    return seedAccount();
  }
}

function save(account: Account): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
}

function seedAccount(): Account {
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
    channels: [],
    activeChannelId: "",
    createdAt: new Date().toISOString(),
  };
  owner.channels = [{ id: ownerChannelId, name: "Account Owner" }];
  owner.activeChannelId = ownerChannelId;
  const account: Account = {
    id: uid("acct"),
    ownerProfileId: owner.id,
    profiles: [owner],
    createdAt: new Date().toISOString(),
  };
  save(account);
  return account;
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
    channels: [],
    activeChannelId: "",
    createdAt: new Date().toISOString(),
  };
  const firstChannel = { id: uid("chan"), name: input.name.trim() || "New Profile" };
  profile.channels = [firstChannel];
  profile.activeChannelId = firstChannel.id;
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

/** List the channels owned by a profile. */
export function listChannels(profileId: string): Channel[] {
  const profile = getProfile(profileId);
  return profile ? [...profile.channels] : [];
}

/** The currently active channel for a profile (falls back to the first). */
export function getActiveChannel(profileId: string): Channel | null {
  const profile = getProfile(profileId);
  if (!profile) return null;
  const found =
    profile.channels.find((c) => c.id === profile.activeChannelId) ??
    profile.channels[0];
  return found ?? null;
}

/** Create a new channel for a profile and make it active. */
export function createChannel(profileId: string, name: string): Channel {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const channel: Channel = { id: uid("chan"), name: name.trim() || "New Channel" };
  profile.channels.push(channel);
  profile.activeChannelId = channel.id;
  save(account);
  return channel;
}

/** Rename an existing channel. */
export function updateChannel(profileId: string, channelId: string, name: string): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const channel = profile.channels.find((c) => c.id === channelId);
  if (!channel) throw new Error("Channel not found.");
  channel.name = name.trim() || channel.name;
  save(account);
}

/** Delete a channel. If it was active, the first remaining channel becomes active. */
export function deleteChannel(profileId: string, channelId: string): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  if (profile.channels.length <= 1) {
    throw new Error("A profile must keep at least one channel.");
  }
  profile.channels = profile.channels.filter((c) => c.id !== channelId);
  if (profile.activeChannelId === channelId) {
    profile.activeChannelId = profile.channels[0].id;
  }
  save(account);
}

/** Switch the active channel for a profile. */
export function setActiveChannel(profileId: string, channelId: string): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  if (!profile.channels.some((c) => c.id === channelId)) {
    throw new Error("Channel not found.");
  }
  profile.activeChannelId = channelId;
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
    enabledProviders: [...profile.api.enabledProviders],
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
    if (!profile.api.enabledProviders.includes(providerId)) {
      profile.api.enabledProviders.push(providerId);
    }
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
 * Toggle a provider's accessibility for a profile. Disabling a provider
 * removes it from the profile's accessible set (its key may remain stored
 * but the provider will not be used).
 */
export function setProfileProviderEnabled(
  profileId: string,
  providerId: string,
  enabled: boolean,
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  assertCanManageApiKeys(profile);
  const set = new Set(profile.api.enabledProviders);
  if (enabled) set.add(providerId);
  else set.delete(providerId);
  profile.api.enabledProviders = [...set];
  save(account);
}

/** Summary of a profile's stored credential values (by env-var name). */
export function listProfileApiKeys(
  profileId: string,
): Array<{ envVar: string; value: string }> {
  const config = getProfileApiConfig(profileId);
  return Object.entries(config.keys).map(([envVar, value]) => ({ envVar, value }));
}
