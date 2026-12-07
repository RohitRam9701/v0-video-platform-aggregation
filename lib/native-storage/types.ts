/**
 * Storage providers for native (uploaded) videos.
 *
 * OmniVid lets a profile store its uploaded videos in any pluggable backend,
 * so a user who owns no server can still keep their videos on a cloud drive
 * (Telegram, WebDAV, …) while the videos stay active and playable inside the
 * app. The same provider interface also covers the local browser storage.
 *
 * Design goal: keep it open. New backends implement `StorageProvider` and are
 * registered in `registry.ts`; the upload/playback flow is provider-agnostic.
 */

/** A stored binary asset, as returned by a provider after saving a file. */
export interface StoredAsset {
  /** Provider-specific identifier (bot file id, WebDAV path, local db key…). */
  assetId: string;
  /** Optional stable, directly-playable URL (remote backends). Local has none. */
  url?: string;
  /** File size in bytes. */
  size: number;
  /** Which provider owns this asset. */
  providerId: string;
}

export interface StorageTestResult {
  ok: boolean;
  message: string;
}

/** Config passed to a provider for a given profile on each call. */
export type ProviderConfig = Record<string, string>;

export interface StorageProvider {
  /** Stable id, e.g. "local", "telegram-bot", "webdav". */
  id: string;
  /** Human label shown in the UI. */
  displayName: string;
  /** Short description of what it is / its limits. */
  description: string;
  /** Whether this provider needs configuration before it can be used. */
  requiresConfig: boolean;
  /** Fields needed to configure it (rendered by the storage dialog). */
  configFields: StorageConfigField[];

  /** Upload a file to the backend and return the stored asset. */
  save(file: File, config: ProviderConfig): Promise<StoredAsset>;
  /** Resolve a playable URL for an asset. Local returns a blob URL (revoke it). */
  resolveUrl(asset: StoredAsset, config: ProviderConfig): Promise<string | null>;
  /** Remove the asset from the backend. */
  delete(asset: StoredAsset, config: ProviderConfig): Promise<void>;
  /** Connectivity / configuration test. */
  test(config: ProviderConfig): Promise<StorageTestResult>;
}

export interface StorageConfigField {
  key: string;
  label: string;
  type: "text" | "password" | "url";
  placeholder?: string;
  help?: string;
  required?: boolean;
}
