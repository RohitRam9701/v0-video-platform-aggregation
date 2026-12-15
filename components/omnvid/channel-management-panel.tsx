"use client";

import { useEffect, useMemo, useState } from "react";
import { Camera, Crown, Save, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { getCommunityChannel, listCommunityAssignableProfiles, setCommunityRole, updateCommunityChannel, type CommunityChannel, type CommunityRole } from "@/lib/community-channel";
import { getChannelAccessRules, updateChannelAccessRules, type AccessTierRules, type ChannelAccessRules } from "@/lib/channel-access";

export function ChannelManagementPanel({ ownerProfileId, channelId, defaultChannelName }: { ownerProfileId: string; channelId: string; defaultChannelName: string }) {
  const [community, setCommunity] = useState<CommunityChannel | null>(null);
  const [rules, setRules] = useState<ChannelAccessRules | null>(null);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [roleTarget, setRoleTarget] = useState("");
  const [role, setRole] = useState<CommunityRole>("member");
  const [saved, setSaved] = useState(false);
  const profiles = useMemo(() => listCommunityAssignableProfiles(ownerProfileId), [ownerProfileId]);

  useEffect(() => {
    const load = () => {
      const c = getCommunityChannel(ownerProfileId, channelId, defaultChannelName + " Community");
      setCommunity(c);
      setName(c.name);
      setAvatar(c.avatar ?? "");
      setRules(getChannelAccessRules(channelId));
    };
    load();
    window.addEventListener("omnvid:community-channel-changed", load);
    window.addEventListener("omnvid:channel-access-changed", load);
    return () => {
      window.removeEventListener("omnvid:community-channel-changed", load);
      window.removeEventListener("omnvid:channel-access-changed", load);
    };
  }, [ownerProfileId, channelId, defaultChannelName]);

  const handleAvatar = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => setAvatar(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  };
  const saveIdentity = () => {
    if (!name.trim() || !avatar) return;
    const current = getCommunityChannel(ownerProfileId, channelId, defaultChannelName + " Community");
    setCommunity(updateCommunityChannel(ownerProfileId, channelId, { name: name.trim(), avatar }));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };
  const saveRules = () => {
    if (!rules) return;
    updateChannelAccessRules(channelId, rules);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };
  const updateTier = (key: "subscriptions" | "memberships", patch: Partial<AccessTierRules>) => {
    setRules(current => current ? { ...current, [key]: { ...current[key], ...patch } } : current);
  };
  const assignRole = () => {
    if (!roleTarget) return;
    const updated = setCommunityRole(ownerProfileId, channelId, roleTarget, role);
    setCommunity(updated);
    setRoleTarget("");
  };

  if (!community || !rules) return null;
  const complete = Boolean(community.name.trim() && community.avatar);
  return (
    <div className="flex flex-col gap-5 rounded-xl border border-border bg-card/40 p-4">
      <div>
        <div className="mb-2 flex items-center gap-2"><Users className="size-4 text-primary" /><h3 className="text-sm font-semibold">Community channel identity</h3></div>
        <p className="mb-3 text-xs text-muted-foreground">This community belongs to your existing channel. It does not create a second owner channel.</p>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex size-16 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">
            {avatar ? <img src={avatar} alt="Community channel display picture" className="size-full object-cover" /> : <Users className="size-6 text-muted-foreground" />}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Label htmlFor="community-channel-name">Community channel name</Label>
            <Input id="community-channel-name" value={name} onChange={event => setName(event.target.value)} placeholder="Enter community name" />
            <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-xs hover:bg-accent">
              <Camera className="size-3.5" /> Choose display picture
              <input type="file" accept="image/*" className="hidden" onChange={event => handleAvatar(event.target.files?.[0])} />
            </label>
          </div>
          <Button size="sm" onClick={saveIdentity} disabled={!name.trim() || !avatar}><Save className="mr-1 size-3.5" />Save identity</Button>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Badge variant={complete ? "secondary" : "destructive"}>{complete ? "Configured" : "Setup required"}</Badge>
          {saved && <span className="text-xs text-muted-foreground">Saved</span>}
        </div>
      </div>

      <div className="border-t border-border pt-4">
        <div className="mb-2 flex items-center gap-2"><Crown className="size-4 text-primary" /><h3 className="text-sm font-semibold">Personal video subscriptions</h3></div>
        <p className="mb-3 text-xs text-muted-foreground">These rules apply only to Personal Videos. Following your channel does not grant subscription access.</p>
        <AccessTierEditor value={rules.subscriptions} onChange={patch => updateTier("subscriptions", patch)} />
      </div>

      <div className="border-t border-border pt-4">
        <div className="mb-2 flex items-center gap-2"><Users className="size-4 text-primary" /><h3 className="text-sm font-semibold">Community video memberships</h3></div>
        <p className="mb-3 text-xs text-muted-foreground">These rules apply only to Community Videos. You configure the tiers here; you do not join your own community.</p>
        <AccessTierEditor value={rules.memberships} onChange={patch => updateTier("memberships", patch)} />
      </div>

      <div className="border-t border-border pt-4">
        <div className="mb-2 flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /><h3 className="text-sm font-semibold">Community roles</h3><Badge variant="secondary">Owner: you</Badge></div>
        <p className="mb-3 text-xs text-muted-foreground">The owner controls the community. Other account profiles can be assigned as admins or members.</p>
        <div className="flex flex-wrap gap-2">
          <select value={roleTarget} onChange={event => setRoleTarget(event.target.value)} className="h-9 min-w-48 rounded-md border border-border bg-background px-2 text-sm">
            <option value="">Select a profile</option>
            {profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </select>
          <select value={role} onChange={event => setRole(event.target.value as CommunityRole)} className="h-9 rounded-md border border-border bg-background px-2 text-sm">
            <option value="admin">Admin</option><option value="member">Member</option>
          </select>
          <Button size="sm" variant="outline" onClick={assignRole} disabled={!roleTarget}>Assign role</Button>
        </div>
        <div className="mt-3 flex flex-col gap-2 text-xs">
          {community.adminProfileIds.map(id => <RoleRow key={id} id={id} role="admin" profiles={profiles} onRemove={() => setCommunityRole(ownerProfileId, channelId, id, "member")} />)}
          {community.memberProfileIds.map(id => <RoleRow key={id} id={id} role="member" profiles={profiles} onRemove={() => setCommunityRole(ownerProfileId, channelId, id, "member")} />)}
          {community.adminProfileIds.length + community.memberProfileIds.length === 0 && <span className="text-muted-foreground">No additional admins or members assigned.</span>}
        </div>
      </div>
      <div className="flex justify-end"><Button onClick={saveRules}><Save className="mr-1 size-3.5" />Save access rules</Button></div>
    </div>
  );
}

function AccessTierEditor({ value, onChange }: { value: AccessTierRules; onChange: (patch: Partial<AccessTierRules>) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.freeEnabled} onChange={event => onChange({ freeEnabled: event.target.checked })} />Free tier enabled</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.paidEnabled} onChange={event => onChange({ paidEnabled: event.target.checked })} />Paid tier enabled</label>
      <div className="flex flex-col gap-1 sm:col-span-2"><Label>Paid price (INR)</Label><Input type="number" min="0" step="1" value={value.paidPrice} onChange={event => onChange({ paidPrice: Number(event.target.value) })} disabled={!value.paidEnabled} /></div>
    </div>
  );
}

function RoleRow({ id, role, profiles, onRemove }: { id: string; role: "admin" | "member"; profiles: ReturnType<typeof listCommunityAssignableProfiles>; onRemove: () => void }) {
  const profile = profiles.find(item => item.id === id);
  return <div className="flex items-center gap-2"><span className="flex-1">{profile?.name ?? "Unknown profile"}</span><Badge variant="secondary">{role}</Badge><Button size="sm" variant="ghost" onClick={onRemove}>Remove</Button></div>;
}
