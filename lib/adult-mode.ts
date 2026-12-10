/**
 * SEPARATE ADULT MODE — client-side store (localStorage).
 *
 * This is a dedicated, gated Adult Mode distinct from the workspace-level
 * "Adult Mode" in profile-store (which only unlocks adult content inside the
 * Entertainment workspace). The separate Adult Mode:
 *   - is available only to eligible (non-child) profiles;
 *   - requires a date of birth confirming 18+ and its OWN PIN (4-8 digits);
 *   - locks for 5 minutes after 5 wrong PIN attempts;
 *   - each successful PIN unlock lasts 30 minutes;
 *   - sites open on their own websites (see lib/adult-sites.ts).
 *
 * No DB or auth service — persistence is localStorage, matching the rest of
 * the OmniVid architecture.
 */
import { isHydrated } from "@/lib/hydration";
import { getProfile } from "@/lib/profile-store";

const STORAGE_KEY = "omnvid.adult.v1";

export const MIN_ADULT_AGE = 18;
const PIN_RE = /^\d{4,8}$/;
const LOCK_MINUTES = 5;
const MAX_PIN_ATTEMPTS = 5;
const UNLOCK_MINUTES = 30;

export interface AdultConfig {
  enabled: boolean;
  /** Date of birth, YYYY-MM-DD. */
  birthDate: string;
  /** SHA-256 hex hash of the Adult Mode PIN. */
  pinHash: string;
  failedAttempts: number;
  /** ISO timestamp when the PIN is locked until, or null. */
  lockedUntil: string | null;
  /** ISO timestamp when the current unlock expires, or null. */
  unlockedUntil: string | null;
}

interface AdultStore {
  [profileId: string]: AdultConfig;
}

function readStore(): AdultStore {
  if (typeof window === "undefined") return {};
  // Until the app hydrates, return the SSR-safe default so the first
  // client render matches the server HTML (avoids hydration mismatches
  // from persisted localStorage data the server never sees).
  if (!isHydrated()) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AdultStore) : {};
  } catch {
    return {};
  }
}

function writeStore(store: AdultStore): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function getAdultConfig(profileId: string): AdultConfig | null {
  return readStore()[profileId] ?? null;
}

export function isAdultEnabled(profileId: string): boolean {
  return Boolean(getAdultConfig(profileId)?.enabled);
}

export function isAdultUnlocked(profileId: string, now: Date = new Date()): boolean {
  const config = getAdultConfig(profileId);
  if (!config?.enabled || !config.unlockedUntil) return false;
  return new Date(config.unlockedUntil).getTime() > now.getTime();
}

/** True when the profile is eligible to use the separate Adult Mode. */
export function isAdultEligible(profileId: string): boolean {
  const profile = getProfile(profileId);
  return Boolean(profile) && !profile?.isChild;
}

/**
 * Computes age from a YYYY-MM-DD date of birth, or null when invalid.
 * (Ported from the server-side reference implementation.)
 */
export function ageOn(dob: string, now: Date = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const d = new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== dob) return null;
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - d.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < d.getUTCDate())) age--;
  return age >= 0 && age < 130 ? age : null;
}

/** Enables Adult Mode: requires an eligible profile, an 18+ DOB, and a 4-8 digit PIN. */
export async function enableAdultMode(
  profileId: string,
  birthDate: string,
  pin: string,
): Promise<void> {
  if (!isAdultEligible(profileId)) {
    throw new Error("Adult Mode is only available to adult (non-child) profiles.");
  }
  const age = ageOn(birthDate);
  if (age === null) {
    throw new Error("Enter a valid date of birth (YYYY-MM-DD).");
  }
  if (age < MIN_ADULT_AGE) {
    throw new Error(`You must be ${MIN_ADULT_AGE} or older to enable Adult Mode.`);
  }
  if (!PIN_RE.test(pin)) {
    throw new Error("PIN must be 4-8 digits.");
  }
  const store = readStore();
  store[profileId] = {
    enabled: true,
    birthDate,
    pinHash: await sha256Hex(pin),
    failedAttempts: 0,
    lockedUntil: null,
    unlockedUntil: null,
  };
  writeStore(store);
}

/** Verifies the Adult Mode PIN, unlocking for 30 minutes. Enforces lockout. */
export async function verifyAdultPin(profileId: string, pin: string): Promise<void> {
  if (!isAdultEligible(profileId)) {
    throw new Error("Adult Mode is only available to adult (non-child) profiles.");
  }
  const config = getAdultConfig(profileId);
  if (!config?.enabled || !config.pinHash) {
    throw new Error("Adult Mode is not enabled.");
  }
  const now = new Date();
  if (config.lockedUntil && new Date(config.lockedUntil).getTime() > now.getTime()) {
    throw new Error("Too many attempts. Try again later.");
  }

  if ((await sha256Hex(pin)) === config.pinHash) {
    const store = readStore();
    store[profileId] = {
      ...config,
      failedAttempts: 0,
      lockedUntil: null,
      unlockedUntil: new Date(now.getTime() + UNLOCK_MINUTES * 60_000).toISOString(),
    };
    writeStore(store);
    return;
  }

  const attempts =
    config.lockedUntil && new Date(config.lockedUntil).getTime() <= now.getTime()
      ? 0
      : config.failedAttempts;
  const nextAttempts = attempts + 1;
  const store = readStore();
  if (nextAttempts >= MAX_PIN_ATTEMPTS) {
    store[profileId] = {
      ...config,
      failedAttempts: 0,
      lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000).toISOString(),
    };
    writeStore(store);
    throw new Error("Too many attempts. Try again later.");
  }
  store[profileId] = { ...config, failedAttempts: nextAttempts };
  writeStore(store);
  throw new Error("Wrong PIN.");
}

/** Immediately locks Adult Mode (clears the unlock, keeps the PIN/DOB). */
export function lockAdultMode(profileId: string): void {
  const config = getAdultConfig(profileId);
  if (!config) return;
  const store = readStore();
  store[profileId] = { ...config, unlockedUntil: null };
  writeStore(store);
}

/**
 * Turns Adult Mode OFF but KEEPS the saved date of birth and PIN. The user can
 * re-enable later with just the PIN — no need to re-enter the date of birth.
 * Use removeAdultMode to fully delete the saved data instead.
 */
export function disableAdultMode(profileId: string): void {
  const config = getAdultConfig(profileId);
  if (!config) return;
  const store = readStore();
  store[profileId] = {
    ...config,
    enabled: false,
    unlockedUntil: null,
    failedAttempts: 0,
    lockedUntil: null,
  };
  writeStore(store);
}

/**
 * Fully deletes the saved date of birth and PIN. Use only when the user wants
 * to wipe the Adult Mode data entirely (e.g. removing a profile's access).
 */
export function removeAdultMode(profileId: string): void {
  const store = readStore();
  delete store[profileId];
  writeStore(store);
}

/** True when the profile has saved Adult Mode credentials (DOB + PIN), even if
 * the mode is currently turned off. */
export function hasSavedAdultCredentials(profileId: string): boolean {
  const config = getAdultConfig(profileId);
  return Boolean(config?.birthDate && config?.pinHash);
}

/**
 * Re-enables Adult Mode using ONLY the PIN — the date of birth was saved
 * earlier and is reused. On success the mode is unlocked immediately.
 */
export async function reEnableAdultMode(profileId: string, pin: string): Promise<void> {
  if (!isAdultEligible(profileId)) {
    throw new Error("Adult Mode is only available to adult (non-child) profiles.");
  }
  const config = getAdultConfig(profileId);
  if (!config?.birthDate || !config?.pinHash) {
    throw new Error("No saved Adult Mode data. Set it up first.");
  }
  if (config.enabled) {
    // Already enabled — just unlock with the PIN.
    await verifyAdultPin(profileId, pin);
    return;
  }
  const now = new Date();
  if (config.lockedUntil && new Date(config.lockedUntil).getTime() > now.getTime()) {
    throw new Error("Too many attempts. Try again later.");
  }
  if (!PIN_RE.test(pin)) {
    throw new Error("PIN must be 4-8 digits.");
  }
  if ((await sha256Hex(pin)) === config.pinHash) {
    const store = readStore();
    store[profileId] = {
      ...config,
      enabled: true,
      failedAttempts: 0,
      lockedUntil: null,
      unlockedUntil: new Date(now.getTime() + UNLOCK_MINUTES * 60_000).toISOString(),
    };
    writeStore(store);
    return;
  }
  const attempts =
    config.lockedUntil && new Date(config.lockedUntil).getTime() <= now.getTime()
      ? 0
      : config.failedAttempts;
  const nextAttempts = attempts + 1;
  const store = readStore();
  if (nextAttempts >= MAX_PIN_ATTEMPTS) {
    store[profileId] = {
      ...config,
      failedAttempts: 0,
      lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000).toISOString(),
    };
    writeStore(store);
    throw new Error("Too many attempts. Try again later.");
  }
  store[profileId] = { ...config, failedAttempts: nextAttempts };
  writeStore(store);
  throw new Error("Wrong PIN.");
}

/**
 * The active content mode for a profile: "adult" when Adult Mode is enabled
 * AND currently unlocked, otherwise "normal". Used to keep uploaded-video data
 * and platform identity separate between the two modes.
 */
export type ActiveMode = "normal" | "adult";

export function getActiveMode(profileId: string, now: Date = new Date()): ActiveMode {
  return isAdultUnlocked(profileId, now) ? "adult" : "normal";
}

/** Summary used by the UI to decide which screen to show. */
export interface AdultStatus {
  eligible: boolean;
  enabled: boolean;
  unlocked: boolean;
  /** True when DOB + PIN are saved (even if the mode is currently off). */
  hasSavedCredentials: boolean;
  lockedUntil: string | null;
  unlockedUntil: string | null;
}

export function getAdultStatus(profileId: string, now: Date = new Date()): AdultStatus {
  const config = getAdultConfig(profileId);
  return {
    eligible: isAdultEligible(profileId),
    enabled: Boolean(config?.enabled),
    unlocked: isAdultUnlocked(profileId, now),
    hasSavedCredentials: Boolean(config?.birthDate && config?.pinHash),
    lockedUntil: config?.lockedUntil ?? null,
    unlockedUntil: config?.unlockedUntil ?? null,
  };
}
