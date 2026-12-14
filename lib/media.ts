import type { MediaItem } from "@/lib/aggregator/types";
import { platformById } from "@/lib/platforms";
import { adultPlatformById } from "@/lib/adult-sites";

/** Minimal platform info used to render a video card badge. */
export type PlatformBadge = { id: string; name: string; color: string; icon: string };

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

/**
 * Resolves platform info for a video. Normal platforms are checked first; if
 * the platform is an adult site (not in platforms.ts), the adult-site info is
 * used so its cards render identically.
 */
export function resolvePlatformBadge(id: string): PlatformBadge | undefined {
  const normal = platformById(id);
  if (normal) return normal;
  const adult = adultPlatformById(id);
  if (adult) return adult;
  // Uploaded (native) videos are not an external platform, but they need a
  // badge so cards/player render identically to provider videos. Prism and
  // Spectrum are the in-app platforms for normal- and adult-mode uploads.
  if (id === "prism") {
    return { id: "prism", name: "Prism", color: "#7C3AED", icon: "PR" };
  }
  if (id === "spectrum") {
    return { id: "spectrum", name: "Spectrum", color: "#E11D48", icon: "SP" };
  }
  if (id === "native") {
    return { id: "native", name: "My Videos", color: "#8b5cf6", icon: "NV" };
  }
  return undefined;
}

export function canEmbed(item: MediaItem): boolean {
  return Boolean(item.embedUrl || item.twitchChannel);
}

/** Derive an iframe-embeddable URL from a watch-page URL when embedUrl is
 *  not stored. This lets saved/liked/history videos (which may have been
 *  stored before embedUrl was added) play in the embedded player. */
export function deriveEmbedUrl(item: MediaItem): string | undefined {
  if (item.embedUrl) return item.embedUrl;
  if (item.twitchChannel) return undefined;
  const url = item.url;
  if (!url) return undefined;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    // YouTube: watch?v=ID, youtu.be/ID, /embed/ID, /shorts/ID
    if (host === "youtube.com" || host === "youtu.be") {
      const v = u.searchParams.get("v") ?? (host === "youtu.be" ? u.pathname.split("/").filter(Boolean)[0] : "");
      if (v) return `https://www.youtube.com/embed/${v}`;
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed" || parts[0] === "shorts" && parts[1]) {
        return `https://www.youtube.com/embed/${parts[1]}`;
      }
    }
    // Vimeo: /video/ID or vimeo.com/ID
    if (host === "vimeo.com") {
      const parts = u.pathname.split("/").filter(Boolean);
      const id = parts[0] === "video" ? parts[1] : parts[0];
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }
    // Dailymotion: /video/ID
    if (host === "www.dailymotion.com" || host === "dailymotion.com") {
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts[0] === "video" && parts[1]) return `https://www.dailymotion.com/embed/video/${parts[1]}`;
    }
    // PeerTube: /w/ID or /videos/watch/ID
    if (host.endsWith(".tube") || host.endsWith(".peertube.host")) {
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts[0] === "w" && parts[1]) return `${u.origin}/embed/video/${parts[1]}`;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

const DIRECT_VIDEO_EXT = /\.(mp4|webm|ogg|ogv|m4v|mov|mkv)((\?|#).*)?$/i;

/** True when the URL points to a direct, downloadable video file. */
export function isDirectVideo(url: string): boolean {
  try {
    const parsed = new URL(url);
    return DIRECT_VIDEO_EXT.test(parsed.pathname);
  } catch {
    return DIRECT_VIDEO_EXT.test(url);
  }
}

/** A playable MIME type for direct video files, or undefined when not a video. */
export function directVideoMime(url: string): string | undefined {
  const match = /\.(mp4|webm|ogg|ogv|m4v|mov|mkv)((\?|#).*)?$/i.exec(url);
  const ext = match?.[1]?.toLowerCase();
  switch (ext) {
    case "mp4":
    case "m4v":
      return "video/mp4";
    case "webm":
      return "video/webm";
    case "ogg":
    case "ogv":
      return "video/ogg";
    case "mov":
      return "video/quicktime";
    case "mkv":
      return "video/x-matroska";
    default:
      return undefined;
  }
}

export function resolveEmbedSrc(item: MediaItem, hostname: string): string | undefined {
  if (item.twitchChannel) {
    const params = new URLSearchParams({ channel: item.twitchChannel, parent: hostname });
    return `https://player.twitch.tv/?${params.toString()}`;
  }
  return item.embedUrl;
}

/**
 * Builds the working Dailymotion embed URL for a video id.
 *
 * Dailymotion now requires a Player ID in every embed URL (enforced since
 * Feb 2026); the legacy geo.dailymotion.com/player.html?video={id} URL returns
 * HTTP 403 "Forbidden" without one. Any URL of the form
 * geo.dailymotion.com/player/{PLAYER_ID}.html?video={id} works from any
 * third-party site once it names a Player ID — including Dailymotion's own
 * publicly-documented default. So we always build a working embed URL: using
 * the caller's Player ID when set, otherwise the documented public default.
 * This keeps Dailymotion on the normal embed-player path (like PeerTube), not
 * an in-app browser.
 */
export const DEFAULT_DAILYMOTION_PLAYER_ID = "x8lr5";

export function dailymotionEmbedUrl(
  videoId: string,
  playerId?: string | null,
): string {
  const id =
    playerId && playerId.trim() ? playerId : DEFAULT_DAILYMOTION_PLAYER_ID;
  return `https://geo.dailymotion.com/player/${id}.html?video=${videoId}`;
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
