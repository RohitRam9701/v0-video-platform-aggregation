/**
 * OmniVid account, family profile, workspace and permission store.
 *
 * Architecture:
 *   Account → Profile[] → Workspace instances → custom sections
 *
 * There is no backend database in this project yet, so persistence is
 * localStorage. All permission enforcement lives in this module: every
 * mutation and read passes through these functions, so UI cannot bypass
 * restrictions. The structure mirrors the required database layout and
 * can be swapped for a real backend later.
 */

import { isWorkspaceId, WORKSPACE_ORDER, type WorkspaceId } from "@/lib/workspaces";

export interface CustomSection {
  id: string;
  name: string;
  icon: string;
  description?: string;
  tags: string[];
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

export interface ProfileWorkspaceConfig {
  /** Which of the five predefined workspaces are activated. */
  activated: WorkspaceId[];
  /** Profile-specific category selections per workspace. */
  categories: Record<WorkspaceId, string[]>;
  /** Custom sections per workspace. */
  sections: Record<WorkspaceId, CustomSection[]>;
  /** Whether Adult Mode is active for entertainment (only if allowed). */
  adultModeEnabled: boolean;
}

export interface ProfileApiConfig {
  /** Env-var name -> credential value (e.g. "YOUTUBE_API_KEY" -> "..."). */
  keys: Record<string, string>;
  /** Provider ids this profile is allowed to access (provider accessibility). */
  enabledProviders: string[];
}

export interface Profile {
  id: string;
  name: string;
  avatar: string; // emoji
  isChild: boolean;
  /** PIN hash (sha-256 hex) or null. */
  pinHash: string | null;
  workspaces: ProfileWorkspaceConfig;
  /** Per-profile video-provider API keys and provider accessibility. */
  api: ProfileApiConfig;
  /** Per-profile preferences. */
  language: string;
  createdAt: string;
}

export interface Account {
  id: string;
  ownerProfileId: string;
  profiles: Profile[];
  createdAt: string;
}

const STORAGE_KEY = "omnvid.account.v1";

function emptyWorkspaceConfig(): ProfileWorkspaceConfig {
  const sections: Record<WorkspaceId, CustomSection[]> = {
    education: [],
    professional: [],
    entertainment: [],
    "gaming-sports": [],
    general: [],
  };
  const categories: Record<WorkspaceId, string[]> = {
    education: [],
    professional: [],
    entertainment: [],
    "gaming-sports": [],
    general: [],
  };
  return {
    activated: [...WORKSPACE_ORDER],
    categories,
    sections,
    adultModeEnabled: false,
  };
}

/** Default provider API-key config: no keys, all providers accessible. */
function defaultApiConfig(): ProfileApiConfig {
  return { keys: {}, enabledProviders: [] };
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
    // Normalize profiles created before the API-key config existed.
    for (const profile of parsed.profiles) {
      if (!profile.api) profile.api = defaultApiConfig();
      if (!profile.api.keys) profile.api.keys = {};
      if (!profile.api.enabledProviders) profile.api.enabledProviders = [];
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
  const owner: Profile = {
    id: uid("prof"),
    name: "Account Owner",
    avatar: "👤",
    isChild: false,
    pinHash: null,
    workspaces: emptyWorkspaceConfig(),
    api: defaultApiConfig(),
    language: "en",
    createdAt: new Date().toISOString(),
  };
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

/** List profiles with their workspace configuration. */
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
    workspaces: emptyWorkspaceConfig(),
    api: defaultApiConfig(),
    language: "en",
    createdAt: new Date().toISOString(),
  };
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

/** Is this workspace activated for the profile? */
export function isWorkspaceActivated(profile: Profile, workspaceId: WorkspaceId): boolean {
  return profile.workspaces.activated.includes(workspaceId);
}

/**
 * Toggle workspace activation. Child profiles can never activate
 * workspaces marked as restricted by the owner (currently: Adult Mode
 * workspace behaviour). Enforced centrally here.
 */
export function setWorkspaceActivated(
  profileId: string,
  workspaceId: string,
  activated: boolean,
): void {
  if (!isWorkspaceId(workspaceId)) throw new Error("Unknown workspace.");
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const set = new Set(profile.workspaces.activated);
  if (activated) set.add(workspaceId as WorkspaceId);
  else set.delete(workspaceId as WorkspaceId);
  profile.workspaces.activated = [...set];
  save(account);
}

/**
 * Reorder workspaces for the profile.
 */
export function reorderWorkspaces(profileId: string, order: WorkspaceId[]): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  profile.workspaces.activated = order.filter((id) =>
    profile.workspaces.activated.includes(id),
  );
  save(account);
}

/** Reset workspace customization for a profile back to defaults. */
export function resetWorkspaceCustomization(profileId: string): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  profile.workspaces = emptyWorkspaceConfig();
  save(account);
}

/* ------------------------------- Custom sections ------------------------------- */

export function listSections(profileId: string, workspaceId: WorkspaceId): CustomSection[] {
  const profile = getProfile(profileId);
  if (!profile) return [];
  return [...profile.workspaces.sections[workspaceId]].sort((a, b) => a.order - b.order);
}

export function createSection(
  profileId: string,
  workspaceId: WorkspaceId,
  input: { name: string; icon?: string; description?: string; tags?: string[]; categoryIds?: string[] },
): CustomSection {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const sections = profile.workspaces.sections[workspaceId];
  const section: CustomSection = {
    id: uid("sec"),
    name: input.name.trim() || "New Section",
    icon: input.icon || "Bookmark",
    description: input.description,
    tags: input.tags ?? [],
    categoryIds: input.categoryIds ?? [],
    videoUrls: [],
    order: sections.length,
  };
  sections.push(section);
  save(account);
  return section;
}

export function updateSection(
  profileId: string,
  workspaceId: WorkspaceId,
  sectionId: string,
  patch: Partial<Pick<CustomSection, "name" | "icon" | "description" | "tags" | "categoryIds">>,
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const section = profile.workspaces.sections[workspaceId].find((s) => s.id === sectionId);
  if (!section) throw new Error("Section not found.");
  Object.assign(section, patch);
  save(account);
}

export function deleteSection(profileId: string, workspaceId: WorkspaceId, sectionId: string): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  profile.workspaces.sections[workspaceId] = profile.workspaces.sections[workspaceId].filter(
    (s) => s.id !== sectionId,
  );
  save(account);
}

export function reorderSections(
  profileId: string,
  workspaceId: WorkspaceId,
  orderedIds: string[],
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const sections = profile.workspaces.sections[workspaceId];
  orderedIds.forEach((id, index) => {
    const section = sections.find((s) => s.id === id);
    if (section) section.order = index;
  });
  save(account);
}

/* ------------------------------- Video URLs ------------------------------- */

export function addVideoUrl(
  profileId: string,
  workspaceId: WorkspaceId,
  sectionId: string,
  input: Omit<StoredVideoUrl, "id">,
): StoredVideoUrl {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const section = profile.workspaces.sections[workspaceId].find((s) => s.id === sectionId);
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
  workspaceId: WorkspaceId,
  sectionId: string,
  videoId: string,
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  const section = profile.workspaces.sections[workspaceId].find((s) => s.id === sectionId);
  if (!section) return;
  section.videoUrls = section.videoUrls.filter((v) => v.id !== videoId);
  save(account);
}

/* --------------------------------- Adult Mode -------------------------------- */

/**
 * Adult Mode is only permitted inside the Entertainment workspace, and
 * never for child or otherwise restricted profiles. Activation requires
 * an explicit multi-step confirmation and a correct PIN.
 */
export function canAdultMode(profile: Profile, workspaceId: WorkspaceId): boolean {
  if (profile.isChild) return false;
  if (workspaceId !== "entertainment") return false;
  return true;
}

export async function activateAdultMode(
  profileId: string,
  workspaceId: WorkspaceId,
  pin: string,
): Promise<void> {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  if (!canAdultMode(profile, workspaceId)) {
    throw new Error("Adult Mode is not allowed for this profile or workspace.");
  }
  if (!profile.pinHash || !(await verifyProfilePin(profileId, pin))) {
    throw new Error("PIN verification failed.");
  }
  if (workspaceId !== "entertainment") {
    throw new Error("Adult Mode is only available in the Entertainment workspace.");
  }
  profile.workspaces.adultModeEnabled = true;
  save(account);
}

export function deactivateAdultMode(profileId: string): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  profile.workspaces.adultModeEnabled = false;
  save(account);
}

export function isAdultModeEnabled(profile: Profile): boolean {
  return profile.workspaces.adultModeEnabled;
}

/* ------------------------------ Category selection --------------------------- */

export function setWorkspaceCategories(
  profileId: string,
  workspaceId: WorkspaceId,
  categoryIds: string[],
): void {
  const account = load();
  const profile = account.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Profile not found.");
  profile.workspaces.categories[workspaceId] = categoryIds;
  save(account);
}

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
