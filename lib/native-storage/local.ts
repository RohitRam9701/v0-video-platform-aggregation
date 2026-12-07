/**
 * Local storage provider — keeps uploaded video binaries in this browser's
 * IndexedDB. No configuration, no network, works offline. This is the default
 * backend so uploads always work even before a cloud provider is configured.
 */

import type { ProviderConfig, StorageProvider, StorageTestResult, StoredAsset } from "./types";

const DB_NAME = "omnvid-native-videos";
const DB_VERSION = 1;
const BLOB_STORE = "blobs";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB."));
  });
  return dbPromise;
}

async function putBlob(id: string, blob: Blob): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, "readwrite");
    tx.objectStore(BLOB_STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getBlob(id: string): Promise<Blob | undefined> {
  if (!id) return undefined; // never call IDBStore.get with an empty key
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, "readonly");
    const request = tx.objectStore(BLOB_STORE).get(id);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error);
  });
}

async function deleteBlob(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, "readwrite");
    tx.objectStore(BLOB_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const localStorageProvider: StorageProvider = {
  id: "local",
  displayName: "Local browser storage",
  description:
    "Videos are stored in this browser (IndexedDB). No setup, works offline, but they are only available on this device/browser.",
  requiresConfig: false,
  configFields: [],

  async save(file: File, _config: ProviderConfig): Promise<StoredAsset> {
    const assetId = `local_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    await putBlob(assetId, file);
    return { assetId, size: file.size, providerId: "local" };
  },

  async resolveUrl(asset: StoredAsset, _config: ProviderConfig): Promise<string | null> {
    const blob = await getBlob(asset.assetId);
    if (!blob) return null;
    return URL.createObjectURL(blob);
  },

  async delete(asset: StoredAsset, _config: ProviderConfig): Promise<void> {
    await deleteBlob(asset.assetId);
  },

  async test(_config: ProviderConfig): Promise<StorageTestResult> {
    try {
      await openDb();
      return { ok: true, message: "Local storage is available." };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Local storage unavailable.",
      };
    }
  },
};

/** Read a stored blob's size (used for storage quota display). */
export async function localAssetSize(assetId: string): Promise<number> {
  const blob = await getBlob(assetId);
  return blob?.size ?? 0;
}

export { getBlob, putBlob, deleteBlob };
