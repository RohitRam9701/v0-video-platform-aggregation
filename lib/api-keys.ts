export interface ApiKeys {
  youtube?: string;
  vimeo?: string;
  dailymotion?: string;
  reddit?: string;
  twitch?: string;
  tiktok?: string;
}

const STORAGE_KEY = "omnivid_api_keys";

export const apiKeyManager = {
  getKeys(): ApiKeys {
    if (typeof window === "undefined") return {};
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  },

  setKey(platform: keyof ApiKeys, key: string): void {
    if (typeof window === "undefined") return;
    try {
      const keys = this.getKeys();
      keys[platform] = key;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
    } catch (error) {
      console.error("[v0] Failed to save API key:", error);
    }
  },

  getKey(platform: keyof ApiKeys): string | undefined {
    return this.getKeys()[platform];
  },

  removeKey(platform: keyof ApiKeys): void {
    if (typeof window === "undefined") return;
    try {
      const keys = this.getKeys();
      delete keys[platform];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
    } catch (error) {
      console.error("[v0] Failed to remove API key:", error);
    }
  },

  clearAllKeys(): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error("[v0] Failed to clear API keys:", error);
    }
  },
};

export const DEMO_API_KEYS = {
  youtube: "AIzaSyDCQ8n6R5gPvWfJqMJbJY1s2sR5gF3M8eE", // Demo key (limited)
  vimeo: "demo_vimeo_token",
  dailymotion: "demo_dailymotion_key",
};
