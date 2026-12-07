/**
 * Storage-provider registry.
 *
 * Holds the set of available storage backends and the per-profile
 * configuration (which provider is active and the values for each provider).
 * Configuration is stored in localStorage, consistent with the rest of the
 * app's local-only persistence.
 *
 * Adding a new backend is one line: implement `StorageProvider` and add it to
 * `PROVIDERS` below. The upload/playback flow is provider-agnostic.
 */

import type { ProviderConfig, StorageProvider } from "./types";
import { localStorageProvider } from "./local";
import { telegramBotProvider } from "./telegram";
import { webdavProvider } from "./webdav";
import { telegramMtprotoProvider } from "./telegram-mtproto";

const CONFIG_KEY = "omnvid.storage.config.v1";
const DEFAULT_PROVIDER_ID = "local";

/** All backends available in the app. Add new ones here to keep it open. */
export const PROVIDERS: StorageProvider[] = [
  localStorageProvider,
  telegramBotProvider,
  telegramMtprotoProvider,
  webdavProvider,
];

export function getProvider(id: string): StorageProvider | undefined {
  return PROVIDERS.find((provider) => provider.id === id);
}

export function listStorageProviders(): StorageProvider[] {
  return PROVIDERS;
}

interface ProfileStorageConfig {
  activeProviderId: string;
  providers: Record<string, ProviderConfig>;
}

function emptyConfig(): ProfileStorageConfig {
  return { activeProviderId: DEFAULT_PROVIDER_ID, providers: {} };
}

function loadAll(): Record<string, ProfileStorageConfig> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ProfileStorageConfig>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveAll(config: Record<string, ProfileStorageConfig>): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

function profileConfig(profileId: string): ProfileStorageConfig {
  const all = loadAll();
  return all[profileId] ?? emptyConfig();
}

function saveProfileConfig(profileId: string, config: ProfileStorageConfig): void {
  const all = loadAll();
  all[profileId] = config;
  saveAll(all);
}

/** The id of the storage provider currently active for a profile. */
export function getActiveProviderId(profileId: string): string {
  return profileConfig(profileId).activeProviderId || DEFAULT_PROVIDER_ID;
}

/** Set the active storage provider for a profile. */
export function setActiveProvider(profileId: string, providerId: string): void {
  const config = profileConfig(profileId);
  config.activeProviderId = providerId;
  saveProfileConfig(profileId, config);
}

/** Get the saved config values for a specific provider (empty if none). */
export function getProviderValues(profileId: string, providerId: string): ProviderConfig {
  return profileConfig(profileId).providers[providerId] ?? {};
}

/** Save the config values for a specific provider. */
export function setProviderValues(
  profileId: string,
  providerId: string,
  values: ProviderConfig,
): void {
  const config = profileConfig(profileId);
  config.providers[providerId] = { ...config.providers[providerId], ...values };
  saveProfileConfig(profileId, config);
}

/** Resolve the active provider for a profile together with its config. */
export function getActiveProvider(profileId: string): {
  provider: StorageProvider;
  config: ProviderConfig;
} {
  const config = profileConfig(profileId);
  const provider = getProvider(config.activeProviderId) ?? localStorageProvider;
  return { provider, config: config.providers[provider.id] ?? {} };
}

/** Resolve any provider by id (used when deleting a video that used another backend). */
export function resolveProvider(providerId: string): {
  provider: StorageProvider;
  config: ProviderConfig;
} {
  // Config is per-profile; callers that delete by provider id pass the
  // profile's stored values. For simplicity here we return an empty config and
  // let callers override via getProviderValues if needed.
  const provider = getProvider(providerId) ?? localStorageProvider;
  return { provider, config: {} };
}

/** Human-readable summary of the active storage for a profile. */
export function activeStorageSummary(profileId: string): string {
  const { provider } = getActiveProvider(profileId);
  return `${provider.displayName} — ${provider.description}`;
}
