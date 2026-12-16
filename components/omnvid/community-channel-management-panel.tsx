"use client";

import { useEffect, useMemo, useState } from "react";
import { Camera, Crown, Save, Search, ShieldCheck, Users, UserPlus, Eye } from "lucide-react";
import { AvatarVisual } from "@/components/omnvid/avatar-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { getCommunityChannel, setCommunityRole, updateCommunityChannel, type CommunityChannel, type CommunityRole } from "@/lib/community-channel";
import { listProfiles } from "@/lib/profile-store";
import { getChannelAccessRules, updateChannelAccessRules, type AccessTierRules } from "@/lib/channel-access";
import { listChannelAccessHolders, listChannelFollowers, reconcileChannelAccess, type ChannelAccessRecord, type ChannelFollowerRecord } from "@/lib/channel-engagement";

type ManagementView = "channel" | "membership" | "members" | "followers";

export function CommunityChannelManagementPanel({ ownerProfileId, channelId }: { ownerProfileId: string; channelId: string }) {
  const [community, setCommunity] = useState<CommunityChannel | null>(null);
  const [rules, setRules] = useState<AccessTierRules | null>(null);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [roleTarget, setRoleTarget] = useState("");
  const [role, setRole] = useState<CommunityRole>("member");
  const [saved, setSaved] = useState(false);
  const [view, setView] = useState<ManagementView>("channel");
  const [memberSearch, setMemberSearch] = useState("");
  const [activeMembers, setActiveMembers] = useState<ChannelAccessRecord[]>([]);
  const [followers, setFollowers] = useState<ChannelFollowerRecord[]>([]);
  const [profiles, setProfiles] = useState(() => listProfiles());

  useEffect(() => {
    const loadProfiles = () => setProfiles(listProfiles());
    loadProfiles();
    window.addEventListener("omnvid:profile-changed", loadProfiles);
    const load = () => {
      const current = getCommunityChannel(ownerProfileId, channelId);
      setCommunity(current);
      setName(current.name);
      setAvatar(current.avatar ?? "");
      const accessRules = getChannelAccessRules(channelId).memberships;
      reconcileChannelAccess(channelId, "community", accessRules.paidPrice, accessRules.freeEnabled, accessRules.paidEnabled);
      setRules(accessRules);
      setActiveMembers(listChannelAccessHolders(channelId, "community"));
      setFollowers(listChannelFollowers(channelId, "community"));
    };
    load();
    window.addEventListener("omnvid:community-channel-changed", load);
    window.addEventListener("omnvid:channel-access-changed", load);
    window.addEventListener("omnvid:channel-engagement-changed", load);
    return () => {
      window.removeEventListener("omnvid:community-channel-changed", load);
      window.removeEventListener("omnvid:channel-access-changed", load);
      window.removeEventListener("omnvid:channel-engagement-changed", load);
      window.removeEventListener("omnvid:profile-changed", loadProfiles);
    };
  }, [ownerProfileId, channelId]);

  const members = useMemo(() => {
    if (!community) return [];
    const directory = new Map<string, { id: string; role: CommunityRole; profile?: (typeof profiles)[number]; access?: ChannelAccessRecord }>();
    directory.set(ownerProfileId, { id: ownerProfileId, role: "owner", profile: profiles.find(profile => profile.id === ownerProfileId) });
    for (const id of community.adminProfileIds) {
      if (id !== ownerProfileId) directory.set(id, { id, role: "admin", profile: profiles.find(profile => profile.id === id) });
    }
    for (const id of community.memberProfileIds) {
      if (!directory.has(id)) directory.set(id, { id, role: "member", profile: profiles.find(profile => profile.id === id) });
    }
    for (const access of activeMembers) {
      const entry = directory.get(access.profileId) ?? { id: access.profileId, role: "member" as const, profile: profiles.find(profile => profile.id === access.profileId) };
      entry.access = access;
      directory.set(access.profileId, entry);
    }
    const query = memberSearch.trim().toLocaleLowerCase();
    return [...directory.values()].filter(entry => !query || (entry.profile?.name ?? "Unknown profile").toLocaleLowerCase().includes(query));
  }, [community, ownerProfileId, profiles, memberSearch, activeMembers]);

  const handleAvatar = (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => setAvatar(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  };
  const saveIdentity = () => {
    const updated = updateCommunityChannel(ownerProfileId, channelId, { name: name.trim(), avatar });
    setCommunity(updated);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };
  const saveRules = () => {
    if (!rules) return;
    const current = getChannelAccessRules(channelId);
    updateChannelAccessRules(channelId, { ...current, memberships: rules });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };
  const assignRole = () => {
    if (!roleTarget) return;
    setCommunity(setCommunityRole(ownerProfileId, channelId, roleTarget, role));
    setRoleTarget("");
  };
  const updateTier = (patch: Partial<AccessTierRules>) => setRules(current => current ? ({ ...current, ...patch }) : current);

  if (!community || !rules) return null;
  return <section className="flex flex-col gap-4 rounded-xl border border-border bg-card/40 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><div className="flex items-center gap-2"><Users className="size-4 text-primary" /><h3 className="text-sm font-semibold">Community channel management</h3><Badge variant="secondary">Community only</Badge></div><p className="mt-1 text-xs text-muted-foreground">{community.name} has its own member list and membership settings, separate from Personal channel subscribers.</p></div>
      <div className="flex items-center gap-2"><Badge variant="outline">{members.length} {members.length === 1 ? "member" : "members"}</Badge><Button size="sm" variant="outline" onClick={() => window.location.assign("/channel-preview?kind=community&ownerProfileId=" + encodeURIComponent(ownerProfileId) + "&channelId=" + encodeURIComponent(channelId) + "&mode=" + (community.mode ?? "normal"))}><Eye className="mr-1 size-3.5" />View channel</Button></div>
    </div>
    <div role="tablist" aria-label="Community channel management sections" className="flex flex-wrap gap-2 border-b border-border pb-2">
      <Button size="sm" variant={view === "channel" ? "default" : "ghost"} onClick={() => setView("channel")}><Crown className="mr-1 size-3.5" />Channel Settings</Button>
      <Button size="sm" variant={view === "membership" ? "default" : "ghost"} onClick={() => setView("membership")}><ShieldCheck className="mr-1 size-3.5" />Membership Settings</Button>
      <Button size="sm" variant={view === "members" ? "default" : "ghost"} onClick={() => setView("members")}><Users className="mr-1 size-3.5" />Members</Button>
      <Button size="sm" variant={view === "followers" ? "default" : "ghost"} onClick={() => setView("followers")}><UserPlus className="mr-1 size-3.5" />Followers</Button>
    </div>

    {view === "members" && <div className="flex flex-col gap-3">
      <div><h4 className="text-sm font-semibold">All members</h4><p className="text-xs text-muted-foreground">One overview of everyone with a Community role or an activated membership. The Membership column shows free, paid, pending-payment and cancelled access separately from administrative roles.</p></div>
      <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={memberSearch} onChange={event => setMemberSearch(event.target.value)} placeholder="Search members by profile name" className="pl-9" /></div>
      <div className="overflow-hidden rounded-lg border border-border">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-3 bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground"><span>Profile</span><span>Role</span><span>Membership</span><span>Action</span></div>
        {members.map(entry => <div key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-3 border-t border-border px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5"><div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">{entry.profile?.avatar ? <AvatarVisual value={entry.profile.avatar} className="size-full" /> : <Users className="size-4 text-muted-foreground" />}</div><div className="min-w-0"><p className="truncate text-sm font-medium">{entry.profile?.name ?? "Unknown profile"}</p><p className="truncate text-[11px] text-muted-foreground">{entry.role === "owner" ? "Channel owner" : "Profile member"}</p></div></div>
          <Badge variant={entry.role === "owner" ? "default" : "secondary"}>{entry.role === "owner" ? "Owner" : entry.role === "admin" ? "Admin" : "Member"}</Badge>
          {entry.access ? <div className="flex flex-col"><Badge variant={entry.access.status === "active" ? "secondary" : "outline"}>{entry.access.status === "payment_required" ? "Payment required" : entry.access.status === "active" ? (entry.access.tier === "free" ? "Free member" : "Paid member") : "Cancelled"}</Badge>{entry.access.status === "active" && entry.access.nextRenewalAt && <span className="text-[10px] text-muted-foreground">Renews {new Date(entry.access.nextRenewalAt).toLocaleDateString()}</span>}</div> : <span className="text-xs text-muted-foreground">Role only</span>}
          {entry.role === "owner" ? <span className="px-2 text-xs text-muted-foreground">Primary</span> : <Button size="sm" variant="ghost" onClick={() => setCommunity(setCommunityRole(ownerProfileId, channelId, entry.id, "none"))}>Remove</Button>}
        </div>)}
        {members.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted-foreground">{memberSearch ? "No members match your search." : "No members are assigned to this Community channel yet."}</p>}
      </div>
      <div className="rounded-lg border border-border p-3">
        <h4 className="mb-2 text-sm font-semibold">Add or change a member's role</h4>
        <div className="flex flex-wrap gap-2">
          <select value={roleTarget} onChange={event => setRoleTarget(event.target.value)} className="h-9 min-w-48 rounded-md border border-border bg-background px-2 text-sm"><option value="">Select a profile</option>{profiles.filter(profile => profile.id !== ownerProfileId).map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select>
          <select value={role} onChange={event => setRole(event.target.value as CommunityRole)} className="h-9 rounded-md border border-border bg-background px-2 text-sm"><option value="admin">Admin</option><option value="member">Member</option></select>
          <Button size="sm" variant="outline" onClick={assignRole} disabled={!roleTarget}>Add / update</Button>
        </div>
      </div>
    </div>}

    {view === "membership" && <div className="flex flex-col gap-3">
      <div><h4 className="text-sm font-semibold">Membership access settings</h4><p className="text-xs text-muted-foreground">These options govern free and paid membership access for this Community channel's videos. They are not the member directory.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rules.freeEnabled} onChange={event => updateTier({ freeEnabled: event.target.checked })} />Free membership enabled</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rules.paidEnabled} onChange={event => updateTier({ paidEnabled: event.target.checked })} />Paid membership enabled</label>
        <div className="flex flex-col gap-1 sm:col-span-2"><Label>Paid membership price (INR)</Label><Input type="number" min="0" step="1" value={rules.paidPrice} onChange={event => updateTier({ paidPrice: Number(event.target.value) })} disabled={!rules.paidEnabled} /></div>
      </div>
      <div className="flex justify-end"><Button size="sm" onClick={saveRules}><Save className="mr-1 size-3.5" />Save membership settings</Button></div>
    </div>}

    {view === "followers" && <div className="flex flex-col gap-3">
      <div><h4 className="text-sm font-semibold">Community channel followers</h4><p className="text-xs text-muted-foreground">People can follow this Community channel without becoming members. Followers can access its public free videos, but following does not grant access to private, paid or members-only videos.</p></div>
      <div className="rounded-lg border border-border p-3"><div className="mb-2 flex items-center justify-between gap-2"><div className="flex items-center gap-2"><Users className="size-4 text-primary" /><h4 className="text-sm font-semibold">Followers overview</h4></div><Badge variant="secondary">{followers.length} followers</Badge></div><div className="divide-y divide-border">{followers.map(item => <div key={item.id} className="flex items-center justify-between gap-3 py-2"><span className="text-sm">{profiles.find(profile => profile.id === item.profileId)?.name ?? "Profile " + item.profileId}</span><span className="text-xs text-muted-foreground">Followed {new Date(item.followedAt).toLocaleDateString()}</span></div>)}{followers.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No followers yet.</p>}</div></div>
    </div>}

    {view === "channel" && <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3"><div className="flex size-14 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">{avatar ? <AvatarVisual value={avatar} className="size-full" /> : <Users className="size-6 text-muted-foreground" />}</div>
      <div className="min-w-0 flex-1"><div className="mb-2"><h4 className="text-sm font-semibold">Community channel settings</h4><p className="text-xs text-muted-foreground">Manage the name and display picture for this Community channel only.</p></div><Label htmlFor="community-name">Community channel name</Label><Input id="community-name" value={name} onChange={event => setName(event.target.value)} /><label className="mt-2 inline-flex w-fit cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-xs hover:bg-accent"><Camera className="size-3.5" />Choose display picture<input type="file" accept="image/*" className="hidden" onChange={event => handleAvatar(event.target.files?.[0])} /></label></div>
      <Button size="sm" onClick={saveIdentity} disabled={!name.trim()}><Save className="mr-1 size-3.5" />Save identity</Button>
      </div>
    </div>}
    {saved && <span className="text-right text-xs text-muted-foreground">Saved</span>}
  </section>;
}
