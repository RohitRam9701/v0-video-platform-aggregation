/**
 * Local prototype for channel follows and access activation.
 *
 * This store is intentionally browser-local. It is useful for UI development
 * only and is NOT an account-backed source of truth. Paid access is never
 * activated here: it requires a verified server-side payment integration.
 */
export type ChannelKind = "personal" | "community";
export type ChannelTier = "free" | "paid";
export type EngagementStatus = "active" | "cancelled";

export interface ChannelFollowerRecord {
  id: string;
  profileId: string;
  channelId: string;
  channelKind: ChannelKind;
  followedAt: string;
}
export interface ChannelAccessRecord {
  id: string;
  profileId: string;
  channelId: string;
  channelKind: ChannelKind;
  tier: ChannelTier;
  status: EngagementStatus;
  activatedAt: string;
  cancelRequestedAt?: string;
  accessUntil?: string;
  monthlyPrice: number;
  paymentReference?: string;
}
interface EngagementData {
  followers: ChannelFollowerRecord[];
  subscriptions: ChannelAccessRecord[];
  memberships: ChannelAccessRecord[];
}
const KEY = "omnivid.channel-engagement.v1";
const empty = (): EngagementData => ({ followers: [], subscriptions: [], memberships: [] });
function read(): EngagementData {
  if (typeof window === "undefined") return empty();
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "{}");
    const data = { ...empty(), ...value } as EngagementData;
    data.followers = Array.isArray(data.followers) ? data.followers : [];
    data.subscriptions = Array.isArray(data.subscriptions) ? data.subscriptions : [];
    data.memberships = Array.isArray(data.memberships) ? data.memberships : [];
    const now = Date.now();
    let changed = false;
    for (const record of [...data.subscriptions, ...data.memberships]) {
      if (record.status === "active" && record.accessUntil && Date.parse(record.accessUntil) < now) {
        record.status = "cancelled";
        changed = true;
      }
    }
    if (changed) localStorage.setItem(KEY, JSON.stringify(data));
    return data;
  } catch { return empty(); }
}
function write(data: EngagementData) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(data));
  window.dispatchEvent(new CustomEvent("omnivid:channel-engagement-changed"));
}
function id(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}
function collection(kind: ChannelKind): "subscriptions" | "memberships" {
  return kind === "personal" ? "subscriptions" : "memberships";
}
export function listChannelFollowers(channelId: string, kind: ChannelKind) {
  return read().followers.filter(x => x.channelId === channelId && x.channelKind === kind)
    .sort((a,b) => a.followedAt.localeCompare(b.followedAt));
}
export function isChannelFollowed(profileId: string, channelId: string, kind: ChannelKind) {
  return read().followers.some(x => x.profileId === profileId && x.channelId === channelId && x.channelKind === kind);
}
export function toggleChannelFollow(profileId: string, channelId: string, kind: ChannelKind) {
  const data = read();
  const index = data.followers.findIndex(x => x.profileId === profileId && x.channelId === channelId && x.channelKind === kind);
  if (index >= 0) data.followers.splice(index, 1);
  else data.followers.push({ id: id("follow"), profileId, channelId, channelKind: kind, followedAt: new Date().toISOString() });
  write(data);
  return index < 0;
}
export function listChannelAccessHolders(channelId: string, kind: ChannelKind) {
  const data = read();
  return data[collection(kind)].filter(x => x.channelId === channelId && x.channelKind === kind);
}
export function getChannelAccessHolder(profileId: string, channelId: string, kind: ChannelKind) {
  return read()[collection(kind)].find(x =>
    x.profileId === profileId &&
    x.channelId === channelId &&
    x.channelKind === kind &&
    x.status === "active" &&
    (!x.accessUntil || Date.parse(x.accessUntil) >= Date.now())
  );
}
export type ActivationResult =
  | { status: "activated"; record: ChannelAccessRecord }
  | { status: "payment_required"; amount: number }
  | { status: "disabled" };
/** Explicitly activate only a free tier. Paid activation must come from a verified server payment event. */
export function activateFreeChannelAccess(profileId: string, channelId: string, kind: ChannelKind, enabled: boolean): ActivationResult {
  if (!enabled) return { status: "disabled" };
  const data = read();
  const key = collection(kind);
  const existing = data[key].find(x => x.profileId === profileId && x.channelId === channelId && x.channelKind === kind);
  if (existing?.status === "active") return { status: "activated", record: existing };
  const record: ChannelAccessRecord = {
    id: id(kind === "personal" ? "sub" : "member"), profileId, channelId, channelKind: kind,
    tier: "free", status: "active", activatedAt: new Date().toISOString(), monthlyPrice: 0,
  };
  if (existing) Object.assign(existing, record);
  else data[key].push(record);
  write(data);
  return { status: "activated", record };
}
/** Paid tiers never activate from a client action or redirect. */
export function requestPaidChannelAccess(amount: number, enabled: boolean): ActivationResult {
  if (!enabled || !Number.isFinite(amount) || amount <= 0) return { status: "disabled" };
  return { status: "payment_required", amount };
}
/** Cancellation uses the exact activation timestamp. This local prototype records intent only. */
export function requestChannelAccessCancellation(profileId: string, channelId: string, kind: ChannelKind) {
  const data = read();
  const key = collection(kind);
  const record = data[key].find(x => x.profileId === profileId && x.channelId === channelId && x.channelKind === kind && x.status === "active");
  if (!record) return null;
  const now = new Date();
  const activated = new Date(record.activatedAt);
  record.cancelRequestedAt = now.toISOString();
  const elapsed = now.getTime() - activated.getTime();
  const within24Hours = elapsed >= 0 && elapsed <= 24 * 60 * 60 * 1000;
  if (!within24Hours) {
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    record.accessUntil = end.toISOString();
  } else {
    record.status = "cancelled";
    record.accessUntil = now.toISOString();
  }
  write(data);
  return { within24Hours, record };
}
