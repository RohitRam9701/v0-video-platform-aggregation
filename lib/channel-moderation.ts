import type { MediaItem } from "@/lib/aggregator/types";
import type { LibraryMode } from "@/lib/library";

type ReportEvidence = { name: string; type: string; size: number; dataUrl: string };
type ModerationData = { blocked: string[]; reports: Array<{ creator: string; videoId: string; title: string; reason: string; details?: string; evidence?: ReportEvidence[]; reportedAt: string }> };
const KEY = "omnivid.channel-moderation.v1";
function storageKey(mode: LibraryMode) { return KEY + "." + mode; }
function read(mode: LibraryMode = "normal"): ModerationData {
  if (typeof window === "undefined") return { blocked: [], reports: [] };
  try {
    const legacy = mode === "normal" ? localStorage.getItem(KEY) : null;
    const value = JSON.parse(localStorage.getItem(storageKey(mode)) || legacy || "{}");
    return { blocked: Array.isArray(value.blocked) ? value.blocked : [], reports: Array.isArray(value.reports) ? value.reports : [] };
  } catch { return { blocked: [], reports: [] }; }
}
function write(data: ModerationData, mode: LibraryMode = "normal") {
  localStorage.setItem(storageKey(mode), JSON.stringify(data));
  window.dispatchEvent(new Event("omnivid:channel-moderation-changed"));
}
export function isChannelBlocked(creator: string, mode: LibraryMode = "normal") { return read(mode).blocked.includes(creator); }
export function blockChannel(creator: string, mode: LibraryMode = "normal") {
  if (!creator) return;
  const data = read(mode);
  if (!data.blocked.includes(creator)) data.blocked.push(creator);
  write(data, mode);
}
export function reportChannel(item: MediaItem, reason: string, details = "", evidence: ReportEvidence[] = [], mode: LibraryMode = "normal") {
  const data = read(mode);
  data.reports.push({ creator: item.creator, videoId: item.id, title: item.title, reason: reason.trim(), details: details.trim(), evidence, reportedAt: new Date().toISOString() });
  write(data, mode);
}
