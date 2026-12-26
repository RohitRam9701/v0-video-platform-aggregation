export type AtlasSearchMode = "normal" | "unrestricted";

export interface AtlasSearchHistoryEntry {
  id: string;
  query: string;
  searchedAt: number;
}

const MAX_HISTORY_ENTRIES = 50;
const STORAGE_PREFIX = "omnvid.atlas.search-history.v1";

/**
 * Atlas history is deliberately stored separately from OmniVid's general
 * search history. Each profile and Atlas mode has its own independent list.
 */
function storageKey(profileId: string, mode: AtlasSearchMode): string {
  return `${STORAGE_PREFIX}.${encodeURIComponent(profileId)}.${mode}`;
}

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function listAtlasSearchHistory(
  profileId: string,
  mode: AtlasSearchMode,
): AtlasSearchHistoryEntry[] {
  const store = storage();
  if (!store || !profileId) return [];

  try {
    const parsed: unknown = JSON.parse(store.getItem(storageKey(profileId, mode)) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is AtlasSearchHistoryEntry =>
        Boolean(
          entry &&
          typeof entry === "object" &&
          typeof entry.id === "string" &&
          typeof entry.query === "string" &&
          entry.query.trim() &&
          typeof entry.searchedAt === "number" &&
          Number.isFinite(entry.searchedAt),
        ),
      )
      .slice(0, MAX_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

export function recordAtlasSearch(
  profileId: string,
  mode: AtlasSearchMode,
  query: string,
  now = Date.now(),
): AtlasSearchHistoryEntry[] {
  const store = storage();
  const normalizedQuery = query.trim().slice(0, 500);
  if (!store || !profileId || normalizedQuery.length < 2) {
    return listAtlasSearchHistory(profileId, mode);
  }

  const existing = listAtlasSearchHistory(profileId, mode);
  const duplicate = existing.find(
    (entry) => entry.query.toLocaleLowerCase() === normalizedQuery.toLocaleLowerCase(),
  );
  const nextEntry: AtlasSearchHistoryEntry = {
    id: duplicate?.id ?? `${now}-${Math.random().toString(36).slice(2, 9)}`,
    query: normalizedQuery,
    searchedAt: now,
  };
  const next = [
    nextEntry,
    ...existing.filter((entry) => entry.id !== duplicate?.id),
  ].slice(0, MAX_HISTORY_ENTRIES);

  try {
    store.setItem(storageKey(profileId, mode), JSON.stringify(next));
  } catch {
    // Storage can be unavailable or full; searching must still work.
  }
  return next;
}

export function removeAtlasSearchHistoryEntry(
  profileId: string,
  mode: AtlasSearchMode,
  entryId: string,
): AtlasSearchHistoryEntry[] {
  const store = storage();
  const next = listAtlasSearchHistory(profileId, mode).filter((entry) => entry.id !== entryId);
  try {
    store?.setItem(storageKey(profileId, mode), JSON.stringify(next));
  } catch {
    // Keep the UI usable when browser storage is unavailable.
  }
  return next;
}

export function clearAtlasSearchHistory(
  profileId: string,
  mode: AtlasSearchMode,
): void {
  try {
    storage()?.removeItem(storageKey(profileId, mode));
  } catch {
    // Clearing history must not interrupt Atlas.
  }
}
