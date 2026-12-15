import { listProfiles } from "@/lib/profile-store";

export type CommunityRole = "owner" | "admin" | "member" | "none";

export interface CommunityChannel {
  channelId: string;
  ownerProfileId: string;
  name: string;
  avatar?: string;
  adminProfileIds: string[];
  memberProfileIds: string[];
  updatedAt: string;
}

const KEY = "omnvid.community-channels.v1";

function readAll(): Record<string, CommunityChannel> {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; }
}

function writeAll(all: Record<string, CommunityChannel>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(all));
  window.dispatchEvent(new Event("omnvid:community-channel-changed"));
}

export function getCommunityChannel(ownerProfileId: string, channelId: string, defaultName = "Community", defaultAvatar?: string): CommunityChannel {
  const all = readAll();
  const key = channelId;
  const existing = all[key];
  if (existing) return existing;
  const created: CommunityChannel = {
    channelId,
    ownerProfileId,
    name: defaultName,
    avatar: defaultAvatar,
    adminProfileIds: [],
    memberProfileIds: [],
    updatedAt: new Date().toISOString(),
  };
  all[key] = created;
  writeAll(all);
  return created;
}

export function updateCommunityChannel(ownerProfileId: string, channelId: string, patch: { name?: string; avatar?: string }): CommunityChannel {
  const all = readAll();
  const current = all[channelId];
  if (!current || current.ownerProfileId !== ownerProfileId) throw new Error("Community channel owner permission required.");
  const updated = { ...current, ...patch, name: patch.name?.trim() || current.name, updatedAt: new Date().toISOString() };
  all[channelId] = updated;
  writeAll(all);
  return updated;
}

export function setCommunityRole(ownerProfileId: string, channelId: string, targetProfileId: string, role: CommunityRole): CommunityChannel {
  const all = readAll();
  const current = all[channelId];
  if (!current || current.ownerProfileId !== ownerProfileId) throw new Error("Only the community owner can manage roles.");
  if (targetProfileId === ownerProfileId && role !== "owner") throw new Error("The owner role cannot be reassigned.");
  const admins = current.adminProfileIds.filter(id => id !== targetProfileId);
  const members = current.memberProfileIds.filter(id => id !== targetProfileId);
  if (role === "admin") admins.push(targetProfileId);
  if (role === "member") members.push(targetProfileId);
  const updated = { ...current, adminProfileIds: admins, memberProfileIds: members, updatedAt: new Date().toISOString() };
  all[channelId] = updated;
  writeAll(all);
  return updated;
}

export function getCommunityRole(channel: CommunityChannel, profileId: string): CommunityRole | null {
  if (channel.ownerProfileId === profileId) return "owner";
  if (channel.adminProfileIds.includes(profileId)) return "admin";
  if (channel.memberProfileIds.includes(profileId)) return "member";
  return null;
}

export function listCommunityAssignableProfiles(ownerProfileId: string) {
  return listProfiles().filter(profile => profile.id !== ownerProfileId);
}
