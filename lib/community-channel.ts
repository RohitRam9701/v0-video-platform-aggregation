import { listProfiles, getActiveChannel, listChannels, type ChannelMode } from "@/lib/profile-store";

export type CommunityRole = "owner" | "admin" | "member" | "none";

export interface CommunityChannel {
  mode?: ChannelMode;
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


const CHANNEL_LIST_KEY = "omnvid.community-channel-list.v1";
const ACTIVE_CHANNEL_KEY = "omnvid.community-active-channel.v1";

function readChannelLists(): Record<string, string[]> {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(CHANNEL_LIST_KEY) || "{}"); } catch { return {}; }
}
function writeChannelLists(value: Record<string, string[]>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CHANNEL_LIST_KEY, JSON.stringify(value));
  window.dispatchEvent(new Event("omnvid:community-channel-list-changed"));
}
function communityScope(profileId: string, mode: ChannelMode) { return profileId + "." + mode; }

export function listCommunityChannels(ownerProfileId: string, mode: ChannelMode = "normal"): CommunityChannel[] {
  const lists = readChannelLists();
  const scope = communityScope(ownerProfileId, mode);
  let ids = lists[scope] ?? [];
  if (!ids.length) {
    // Migrate only Community identities that already existed in the legacy
    // store. Do not manufacture Community channels from Personal channels:
    // the two channel systems have independent identities and allowances.
    const legacyPersonalChannels = listChannels(ownerProfileId, mode);
    const legacyRecords = readAll();
    const existingLegacy = legacyPersonalChannels.filter(channel => Boolean(legacyRecords[channel.id]));
    if (existingLegacy.length) {
      ids = existingLegacy.map(personalChannel => {
        const legacy = getCommunityChannel(ownerProfileId, personalChannel.id, personalChannel.name + " Community", personalChannel.avatar);
        return legacy.channelId;
      });
      lists[scope] = ids;
      writeChannelLists(lists);
      const oldActive = getActiveChannel(ownerProfileId, mode)?.id ?? ids[0];
      let active: Record<string, string> = {};
      try { active = JSON.parse(localStorage.getItem(ACTIVE_CHANNEL_KEY) || "{}"); } catch { /* empty */ }
      if (!active[scope]) {
        active[scope] = ids.includes(oldActive) ? oldActive : ids[0];
        localStorage.setItem(ACTIVE_CHANNEL_KEY, JSON.stringify(active));
      }
    }
  }
  return ids.map(id => readAll()[id]).filter((item): item is CommunityChannel => Boolean(item));
}

export function getActiveCommunityChannelId(ownerProfileId: string, mode: ChannelMode = "normal"): string {
  const scope = communityScope(ownerProfileId, mode);
  if (typeof window === "undefined") return "";
  try { return JSON.parse(localStorage.getItem(ACTIVE_CHANNEL_KEY) || "{}")[scope] ?? ""; } catch { return ""; }
}

export function getActiveCommunityChannel(ownerProfileId: string, mode: ChannelMode = "normal"): CommunityChannel | null {
  const scope = communityScope(ownerProfileId, mode);
  let activeId = "";
  if (typeof window !== "undefined") {
    try { activeId = JSON.parse(localStorage.getItem(ACTIVE_CHANNEL_KEY) || "{}")[scope] ?? ""; } catch { /* empty */ }
  }
  const channels = listCommunityChannels(ownerProfileId, mode);
  return channels.find(channel => channel.channelId === activeId) ?? channels[0] ?? null;
}

export function setActiveCommunityChannel(ownerProfileId: string, channelId: string, mode: ChannelMode = "normal"): void {
  const channels = listCommunityChannels(ownerProfileId, mode);
  if (!channels.some(channel => channel.channelId === channelId)) throw new Error("Community channel not found.");
  const scope = communityScope(ownerProfileId, mode);
  let active: Record<string, string> = {};
  try { active = JSON.parse(localStorage.getItem(ACTIVE_CHANNEL_KEY) || "{}"); } catch { /* empty */ }
  active[scope] = channelId;
  localStorage.setItem(ACTIVE_CHANNEL_KEY, JSON.stringify(active));
  window.dispatchEvent(new Event("omnvid:community-channel-list-changed"));
}

export function createCommunityChannel(ownerProfileId: string, name: string, mode: ChannelMode = "normal"): CommunityChannel {
  const normalCount = listCommunityChannels(ownerProfileId, "normal").length;
  const adultCount = listCommunityChannels(ownerProfileId, "adult").length;
  if (normalCount + adultCount >= 2) {
    throw new Error("This profile has reached its 2 free Community channel limit. Upgrade the channel plan to add more.");
  }
  const cleanName = name.trim();
  if (!cleanName) throw new Error("Enter a community channel name.");
  const channelId = `community_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  const created = getCommunityChannel(ownerProfileId, channelId, cleanName);
  const lists = readChannelLists();
  const scope = communityScope(ownerProfileId, mode);
  lists[scope] = [...(lists[scope] ?? []), channelId];
  writeChannelLists(lists);
  setActiveCommunityChannel(ownerProfileId, channelId, mode);
  return { ...created, mode };
}

export function deleteCommunityChannel(ownerProfileId: string, channelId: string, mode: ChannelMode = "normal"): void {
  const lists = readChannelLists();
  const scope = communityScope(ownerProfileId, mode);
  const ids = lists[scope] ?? [];
  if (ids.length <= 1) throw new Error("Keep at least one community channel.");
  let activeId = "";
  try { activeId = JSON.parse(localStorage.getItem(ACTIVE_CHANNEL_KEY) || "{}")[scope] ?? ""; } catch { /* empty */ }
  const current = readAll()[channelId];
  if (!current || current.ownerProfileId !== ownerProfileId) throw new Error("Community channel owner permission required.");
  lists[scope] = ids.filter(id => id !== channelId);
  writeChannelLists(lists);
  if (activeId === channelId) setActiveCommunityChannel(ownerProfileId, lists[scope][0], mode);
}
