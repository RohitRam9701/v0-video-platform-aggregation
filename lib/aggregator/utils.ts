import type { MediaKind } from "./types";

/**
 * Short-form upper bound in seconds. Per the defined short-form length
 * (15s–3min broad), any video up to 3 minutes is short-form; longer is
 * long-form. Previously this was 60s, which wrongly classified 1–3 minute
 * videos (common on TikTok / Reels / Shorts) as "long".
 */
const SHORT_MAX_SECONDS = 180;

export function kindFor(durationSeconds?: number): MediaKind {
  return durationSeconds !== undefined && durationSeconds > 0 && durationSeconds <= SHORT_MAX_SECONDS
    ? "short"
    : "long";
}

/** Parses ISO 8601 durations such as PT1H2M3S. */
export function parseIsoDuration(iso?: string): number | undefined {
  const match = iso ? /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso) : null;
  if (!match) return undefined;
  const [, days, hours, minutes, seconds] = match;
  return (
    Number(days ?? 0) * 86_400 +
    Number(hours ?? 0) * 3_600 +
    Number(minutes ?? 0) * 60 +
    Number(seconds ?? 0)
  );
}

/** Parses runtimes such as "1:02:03", "45:10" or "90 min". */
export function parseRuntime(text?: string): number | undefined {
  if (!text) return undefined;
  const minutes = /^(\d+(?:\.\d+)?)\s*min/i.exec(text.trim());
  if (minutes) return Math.round(Number(minutes[1]) * 60);
  const parts = text.split(":").map(Number);
  if (parts.some((part) => Number.isNaN(part))) return undefined;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

export function toCount(value?: string | number | null): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function isoFromUnix(seconds?: number | string): string | undefined {
  const parsed = toCount(seconds);
  if (parsed === undefined || parsed <= 0) return undefined;
  return new Date(parsed * 1000).toISOString();
}

export function isoFromDate(value?: string): string | undefined {
  if (!value) return undefined;
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

export function firstLine(text: string, maxLength = 140): string {
  const withoutLinks = text.replace(/https?:\/\/\S+/g, "").trim();
  const line = withoutLinks.split("\n")[0]?.trim() ?? "";
  return line.slice(0, maxLength);
}
