import type { MembershipTier } from "@/lib/library";

export interface AccessTierRules {
  freeEnabled: boolean;
  paidEnabled: boolean;
  paidPrice: number;
}

export interface ChannelAccessRules {
  /** Applies only to personal videos. */
  subscriptions: AccessTierRules;
  /** Applies only to Community Videos. */
  memberships: AccessTierRules;
}

const KEY = "omnvid.channel-access.v1";
const DEFAULT_TIER: AccessTierRules = { freeEnabled: true, paidEnabled: false, paidPrice: 0 };

function readAll(): Record<string, ChannelAccessRules> {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; }
}

export function getChannelAccessRules(channelId: string): ChannelAccessRules {
  const saved = readAll()[channelId];
  return {
    subscriptions: { ...DEFAULT_TIER, ...(saved?.subscriptions ?? {}) },
    memberships: { ...DEFAULT_TIER, ...(saved?.memberships ?? {}) },
  };
}

export function updateChannelAccessRules(channelId: string, rules: ChannelAccessRules): void {
  if (typeof window === "undefined") return;
  const all = readAll();
  all[channelId] = {
    subscriptions: { ...rules.subscriptions, paidPrice: Math.max(0, Number(rules.subscriptions.paidPrice) || 0) },
    memberships: { ...rules.memberships, paidPrice: Math.max(0, Number(rules.memberships.paidPrice) || 0) },
  };
  localStorage.setItem(KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent("omnvid:channel-access-changed", { detail: { channelId } }));
}

export function enabledAccessTiers(rules: AccessTierRules): MembershipTier[] {
  const tiers: MembershipTier[] = [];
  if (rules.freeEnabled) tiers.push("free");
  if (rules.paidEnabled) tiers.push("paid");
  return tiers;
}

export function canAccessTier(rules: AccessTierRules, tier: MembershipTier): boolean {
  return tier === "free" ? rules.freeEnabled : rules.paidEnabled;
}
