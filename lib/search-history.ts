export type SearchMode = "browse" | "ai";
export interface SearchHistoryEntry { id: string; query: string; mode: SearchMode; modelId?: string; searchedAt: number; }
const KEY = "omnvid.search-history.v1";
const LIMIT = 40;
function storageKey(profileId: string) { return `${KEY}.${encodeURIComponent(profileId)}`; }
export function listSearchHistory(profileId: string): SearchHistoryEntry[] {
  if (typeof window === "undefined" || !profileId) return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(profileId)) ?? "[]");
    return Array.isArray(value) ? value.filter((entry): entry is SearchHistoryEntry => Boolean(entry && typeof entry.id === "string" && typeof entry.query === "string" && (entry.mode === "browse" || entry.mode === "ai") && typeof entry.searchedAt === "number")).slice(0, LIMIT) : [];
  } catch { return []; }
}
export function recordSearchHistory(profileId: string, query: string, mode: SearchMode, modelId?: string): SearchHistoryEntry[] {
  const value = query.trim().slice(0, 500);
  if (!value || typeof window === "undefined") return listSearchHistory(profileId);
  const current = listSearchHistory(profileId);
  const previous = current.find(item => item.query.toLowerCase() === value.toLowerCase() && item.mode === mode && item.modelId === modelId);
  const next: SearchHistoryEntry[] = [{ id: previous?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2,8)}`, query: value, mode, modelId, searchedAt: Date.now() }, ...current.filter(item => item.id !== previous?.id)].slice(0, LIMIT);
  try { localStorage.setItem(storageKey(profileId), JSON.stringify(next)); } catch {}
  return next;
}
export function clearSearchHistory(profileId: string) { try { localStorage.removeItem(storageKey(profileId)); } catch {} }
