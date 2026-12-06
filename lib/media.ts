import type { MediaItem } from "@/lib/aggregator/types";

const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const RELATIVE_UNITS: [label: string, seconds: number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

export function currentHostname(): string {
  return typeof window === "undefined" ? "localhost" : window.location.hostname;
}

export function canEmbed(item: MediaItem): boolean {
  return Boolean(item.embedUrl || item.twitchChannel);
}

export function resolveEmbedSrc(item: MediaItem, hostname: string): string | undefined {
  if (item.twitchChannel) {
    const params = new URLSearchParams({ channel: item.twitchChannel, parent: hostname });
    return `https://player.twitch.tv/?${params.toString()}`;
  }
  return item.embedUrl;
}

export function formatCount(value?: number): string {
  return value === undefined ? "" : compactNumber.format(value);
}

export function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return "";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${minutes}:${pad(secs)}`;
}

export function formatAgo(iso?: string): string {
  if (!iso) return "";
  const elapsed = (Date.now() - Date.parse(iso)) / 1000;
  if (!Number.isFinite(elapsed)) return "";
  if (elapsed < 60) return "just now";
  for (const [label, seconds] of RELATIVE_UNITS) {
    if (elapsed >= seconds) {
      const count = Math.floor(elapsed / seconds);
      return `${count} ${label}${count > 1 ? "s" : ""} ago`;
    }
  }
  return "";
}
