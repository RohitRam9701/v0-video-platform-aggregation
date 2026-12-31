export type UploadDateFilter = "all" | "today" | "week" | "month" | "year" | "custom";

/**
 * Match a video's published/upload timestamp against the Browse upload-date
 * filter. Custom datetime-local values are interpreted in the user's local
 * timezone; the end value includes the whole selected minute.
 */
export function matchesUploadDate(
  publishedAt: string | null | undefined,
  filter: UploadDateFilter,
  customStart = "",
  customEnd = "",
  now = new Date(),
): boolean {
  if (filter === "all") return true;
  const timestamp = Date.parse(publishedAt ?? "");
  if (!Number.isFinite(timestamp)) return false;

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const nowTimestamp = now.getTime();
  if (filter === "today") return timestamp >= start.getTime() && timestamp <= nowTimestamp;
  if (filter === "week") {
    const mondayOffset = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - mondayOffset);
    return timestamp >= start.getTime() && timestamp <= nowTimestamp;
  }
  if (filter === "month") {
    start.setDate(1);
    return timestamp >= start.getTime() && timestamp <= nowTimestamp;
  }
  if (filter === "year") {
    start.setMonth(0, 1);
    return timestamp >= start.getTime() && timestamp <= nowTimestamp;
  }

  if (filter === "custom") {
    const lower = customStart ? Date.parse(customStart) : Number.NaN;
    const upper = customEnd ? Date.parse(customEnd) + 60_000 - 1 : Number.NaN;
    if (Number.isFinite(lower) && timestamp < lower) return false;
    if (Number.isFinite(upper) && timestamp > upper) return false;
    return true;
  }

  return false;
}
