"use client";

import { useEffect, useMemo, useState } from "react";
import { Camera, Save, ShieldCheck, Users } from "lucide-react";
import { AvatarVisual } from "@/components/omnvid/avatar-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { getCommunityChannel, listCommunityAssignableProfiles, setCommunityRole, updateCommunityChannel, type CommunityChannel, type CommunityRole } from "@/lib/community-channel";
import { getChannelAccessRules, updateChannelAccessRules, type AccessTierRules } from "@/lib/channel-access";

export function CommunityChannelManagementPanel({ ownerProfileId, channelId }: { ownerProfileId: string; channelId: string }) {
  const [community, setCommunity] = useState<CommunityChannel | null>(null);
  const [rules, setRules] = useState<AccessTierRules | null>(null);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [roleTarget, setRoleTarget] = useState("");
  const [role, setRole] = useState<CommunityRole>("member");
  const [saved, setSaved] = useState(false);
  const profiles = useMemo(() => listCommunityAssignableProfiles(ownerProfileId), [ownerProfileId]);

  useEffect(() => {
    const load = () => {
      const current = getCommunityChannel(ownerProfileId, channelId);
      setCommunity(current);
      setName(current.name);
      setAvatar(current.avatar ?? "");
      setRules(getChannelAccessRules(channelId).memberships);
    };
    load();
    window.addEventListener("omnvid:community-channel-changed", load);
    window.addEventListener("omnvid:channel-access-changed", load);
    return () => {
      window.removeEventListener("omnvid:community-channel-changed", load);
      window.removeEventListener("omnvid:channel-access-changed", load);
    };
  }, [ownerProfileId, channelId]);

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
  return <section className="flex flex-col gap-5 rounded-xl border border-border bg-card/40 p-4">
    <div>
      <div className="mb-2 flex items-center gap-2"><Users className="size-4 text-primary" /><h3 className="text-sm font-semibold">Community channel identity</h3><Badge variant="secondary">Community only</Badge></div>
      <p className="mb-3 text-xs text-muted-foreground">This identity, its members and its settings belong only to this Community channel. Personal channel settings are separate.</p>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex size-14 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">{avatar ? <AvatarVisual value={avatar} className="size-full" /> : <Users className="size-6 text-muted-foreground" />}</div>
        <div className="min-w-0 flex-1">
          <Label htmlFor="community-name">Community channel name</Label>
          <Input id="community-name" value={name} onChange={event => setName(event.target.value)} />
          <label className="mt-2 inline-flex w-fit cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-xs hover:bg-accent"><Camera className="size-3.5" />Choose display picture<input type="file" accept="image/*" className="hidden" onChange={event => handleAvatar(event.target.files?.[0])} /></label>
        </div>
        <Button size="sm" onClick={saveIdentity} disabled={!name.trim()}><Save className="mr-1 size-3.5" />Save identity</Button>
      </div>
    </div>
    <div className="border-t border-border pt-4">
      <div className="mb-2 flex items-center gap-2"><Users className="size-4 text-primary" /><h3 className="text-sm font-semibold">Community memberships</h3></div>
      <p className="mb-3 text-xs text-muted-foreground">These tiers apply only to videos uploaded to this Community channel.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rules.freeEnabled} onChange={event => updateTier({ freeEnabled: event.target.checked })} />Free membership enabled</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rules.paidEnabled} onChange={event => updateTier({ paidEnabled: event.target.checked })} />Paid membership enabled</label>
        <div className="flex flex-col gap-1 sm:col-span-2"><Label>Paid membership price (INR)</Label><Input type="number" min="0" step="1" value={rules.paidPrice} onChange={event => updateTier({ paidPrice: Number(event.target.value) })} disabled={!rules.paidEnabled} /></div>
      </div>
      <div className="mt-3 flex justify-end"><Button size="sm" onClick={saveRules}><Save className="mr-1 size-3.5" />Save membership settings</Button></div>
    </div>
    <div className="border-t border-border pt-4">
      <div className="mb-2 flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /><h3 className="text-sm font-semibold">Community members and roles</h3><Badge variant="secondary">Owner: you</Badge></div>
      <p className="mb-3 text-xs text-muted-foreground">View and manage every profile assigned to this Community channel. This member list is separate from Personal channel subscribers.</p>
      <div className="flex flex-wrap gap-2">
        <select value={roleTarget} onChange={event => setRoleTarget(event.target.value)} className="h-9 min-w-48 rounded-md border border-border bg-background px-2 text-sm"><option value="">Select a profile</option>{profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select>
        <select value={role} onChange={event => setRole(event.target.value as CommunityRole)} className="h-9 rounded-md border border-border bg-background px-2 text-sm"><option value="admin">Admin</option><option value="member">Member</option></select>
        <Button size="sm" variant="outline" onClick={assignRole} disabled={!roleTarget}>Assign role</Button>
      </div>
      <div className="mt-3 flex flex-col gap-2 text-xs">
        <div className="flex items-center gap-2 rounded-md bg-muted/50 px-2 py-2"><span className="flex-1 font-medium">{profiles.find(profile => profile.id === ownerProfileId)?.name ?? "Channel owner"}</span><Badge>Owner</Badge></div>
        {community.adminProfileIds.map(id => <RoleRow key={id} id={id} role="admin" profiles={profiles} onRemove={() => setCommunity(setCommunityRole(ownerProfileId, channelId, id, "none"))} />)}
        {community.memberProfileIds.map(id => <RoleRow key={id} id={id} role="member" profiles={profiles} onRemove={() => setCommunity(setCommunityRole(ownerProfileId, channelId, id, "none"))} />)}
        {community.adminProfileIds.length + community.memberProfileIds.length === 0 && <span className="text-muted-foreground">No additional admins or members assigned.</span>}
      </div>
    </div>
    {saved && <span className="text-right text-xs text-muted-foreground">Saved</span>}
  </section>;
}

function RoleRow({ id, role, profiles, onRemove }: { id: string; role: "admin" | "member"; profiles: ReturnType<typeof listCommunityAssignableProfiles>; onRemove: () => void }) {
  const profile = profiles.find(item => item.id === id);
  return <div className="flex items-center gap-2"><span className="flex-1">{profile?.name ?? "Unknown profile"}</span><Badge variant="secondary">{role}</Badge><Button size="sm" variant="ghost" onClick={onRemove}>Remove</Button></div>;
}
