import type { MediaItem } from "@/lib/aggregator/types";

type ReportEvidence = { name: string; type: string; size: number; dataUrl: string };
type ModerationData = { blocked: string[]; reports: Array<{ creator: string; videoId: string; title: string; reason: string; details?: string; evidence?: ReportEvidence[]; reportedAt: string }> };
const KEY = "omnivid.channel-moderation.v1";
function read(): ModerationData {
  if (typeof window === "undefined") return { blocked: [], reports: [] };
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { blocked: Array.isArray(value.blocked) ? value.blocked : [], reports: Array.isArray(value.reports) ? value.reports : [] };
  } catch { return { blocked: [], reports: [] }; }
}
function write(data: ModerationData) {
  localStorage.setItem(KEY, JSON.stringify(data));
  window.dispatchEvent(new Event("omnivid:channel-moderation-changed"));
}
export function isChannelBlocked(creator: string) { return read().blocked.includes(creator); }
export function blockChannel(creator: string) {
  if (!creator) return;
  const data = read();
  if (!data.blocked.includes(creator)) data.blocked.push(creator);
  write(data);
}
export function reportChannel(item: MediaItem, reason: string, details = "", evidence: ReportEvidence[] = []) {
  const data = read();
  data.reports.push({ creator: item.creator, videoId: item.id, title: item.title, reason: reason.trim(), details: details.trim(), evidence, reportedAt: new Date().toISOString() });
  write(data);
}
