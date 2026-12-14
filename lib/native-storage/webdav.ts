/**
 * WebDAV storage provider — a generic cloud-drive backend.
 *
 * Works with any WebDAV-enabled drive (Nextcloud, ownCloud, Synology, a VPS,
 * etc.), so users can plug in a cloud drive they already have. Files are PUT
 * to the drive and streamed back with HTTP Basic auth for in-app playback.
 * No server owned by the user is required beyond the WebDAV host they choose.
 */

import type { ProviderConfig, StorageProvider, StorageTestResult, StoredAsset } from "./types";

function joinUrl(base: string, path: string): string {
  const trimmed = base.replace(/\/+$/, "");
  const clean = path.replace(/^\/+/, "");
  return `${trimmed}/${clean}`;
}

function basicAuth(username: string, password: string): string {
  return `Basic ${btoa(`${username}:${password}`)}`;
}

export const webdavProvider: StorageProvider = {
  id: "webdav",
  displayName: "WebDAV cloud drive",
  description:
    "Store videos on any WebDAV cloud drive (Nextcloud, ownCloud, Synology, a VPS…). Plug in a drive you already have; files stream back with auth for in-app playback.",
  requiresConfig: true,
  configFields: [
    {
      key: "url",
      label: "WebDAV URL",
      type: "url",
      placeholder: "https://cloud.example.com/remote.php/dav/files/user/",
      help: "The WebDAV base URL of your drive.",
      required: true,
    },
    {
      key: "username",
      label: "Username",
      type: "text",
      required: true,
    },
    {
      key: "password",
      label: "Password / app token",
      type: "password",
      required: true,
    },
  ],

  async save(file: File, config: ProviderConfig): Promise<StoredAsset> {
    if (!config.url || !config.username) {
      throw new Error("Configure the WebDAV URL, username and password first.");
    }
    const assetId = `wd_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    // Unique remote path so uploads never collide.
    const remotePath = `omnvid/${assetId}_${file.name}`.replace(/\s+/g, "_");
    const url = joinUrl(config.url, remotePath);

    const response = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: basicAuth(config.username, config.password ?? ""),
        "Content-Type": file.type || "application/octet-stream",
      },
      body: file,
    });
    if (!response.ok) {
      throw new Error(`WebDAV upload failed: HTTP ${response.status} ${response.statusText}`);
    }
    return { assetId, url, size: file.size, providerId: "webdav" };
  },

  async resolveUrl(asset: StoredAsset, config: ProviderConfig): Promise<string | null> {
    // WebDAV downloads need auth, so fetch with credentials and expose a
    // local blob URL. The caller must revoke the URL when done.
    if (!config.url || !asset.url) return null;
    const response = await fetch(asset.url, {
      headers: { Authorization: basicAuth(config.username ?? "", config.password ?? "") },
    });
    if (!response.ok) {
      throw new Error(`WebDAV download failed: HTTP ${response.status}`);
    }
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },

  async delete(asset: StoredAsset, config: ProviderConfig): Promise<void> {
    if (!config.url || !asset.url) return;
    await fetch(asset.url, {
      method: "DELETE",
      headers: { Authorization: basicAuth(config.username ?? "", config.password ?? "") },
    });
  },

  async test(config: ProviderConfig): Promise<StorageTestResult> {
    try {
      const { url, username, password } = config;
      if (!url || !username) return { ok: false, message: "Enter the URL, username and password." };
      // PROPFIND is the standard WebDAV discovery call.
      const response = await fetch(url, {
        method: "PROPFIND",
        headers: {
          Authorization: basicAuth(username, password ?? ""),
          Depth: "0",
        },
      });
      if (response.status === 207 || response.status === 200 || response.status === 204) {
        return { ok: true, message: "WebDAV connection verified." };
      }
      return {
        ok: false,
        message: `WebDAV responded with HTTP ${response.status}. Check the URL and credentials.`,
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Could not reach the WebDAV server.",
      };
    }
  },
};
