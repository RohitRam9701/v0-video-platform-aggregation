"use client";

import { useEffect, useState } from "react";
import { Crown, Save, Users, Settings2, Trash2, UserPlus, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { appConfirm } from "@/components/omnvid/app-dialog-provider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { AvatarPicker } from "@/components/omnvid/avatar-picker";
import { getChannelAccessRules, updateChannelAccessRules, type AccessTierRules } from "@/lib/channel-access";
import { deleteChannel, updateChannel, listProfiles, getActiveChannel, setActiveChannel } from "@/lib/profile-store";
import { listChannelAccessHolders, listChannelFollowers, reconcileChannelAccess, type ChannelAccessRecord, type ChannelFollowerRecord } from "@/lib/channel-engagement";
import type { ChannelMode } from "@/lib/profile-store";

export function ChannelManagementPanel({
  ownerProfileId,
  channelId,
  defaultChannelName,
  defaultChannelAvatar,
  mode,
  onChannelChanged,
}: {
  ownerProfileId: string;
  channelId: string;
  defaultChannelName: string;
  defaultChannelAvatar?: string;
  mode: ChannelMode;
  onChannelChanged: () => void;
}) {
  const [rules, setRules] = useState<AccessTierRules | null>(null);
  const [saved, setSaved] = useState(false);
  const [view, setView] = useState<"channel" | "subscription" | "subscribers" | "followers">("channel");
  const [channelName, setChannelName] = useState(defaultChannelName);
  const [channelAvatar, setChannelAvatar] = useState(defaultChannelAvatar ?? "");
  const [channelSaved, setChannelSaved] = useState(false);
  const [error, setError] = useState("");
  const [subscribers, setSubscribers] = useState<ChannelAccessRecord[]>([]);
  const [followers, setFollowers] = useState<ChannelFollowerRecord[]>([]);
  const profileNames = new Map(listProfiles().map(profile => [profile.id, profile.name]));

  useEffect(() => {
    const load = () => { const accessRules = getChannelAccessRules(channelId).subscriptions; reconcileChannelAccess(channelId, "personal", accessRules.paidPrice, accessRules.freeEnabled, accessRules.paidEnabled); setRules(accessRules); setSubscribers(listChannelAccessHolders(channelId, "personal")); setFollowers(listChannelFollowers(channelId, "personal")); };
    load();
    window.addEventListener("omnvid:channel-access-changed", load);
    window.addEventListener("omnvid:channel-engagement-changed", load);
    return () => { window.removeEventListener("omnvid:channel-access-changed", load); window.removeEventListener("omnvid:channel-engagement-changed", load); };
  }, [channelId]);

  useEffect(() => {
    setChannelName(defaultChannelName);
    setChannelAvatar(defaultChannelAvatar ?? "");
  }, [channelId, defaultChannelName, defaultChannelAvatar]);

  const saveSubscriptions = () => {
    if (!rules) return;
    const current = getChannelAccessRules(channelId);
    updateChannelAccessRules(channelId, { ...current, subscriptions: rules });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  const saveChannel = () => {
    setError("");
    try {
      updateChannel(ownerProfileId, channelId, channelName, mode, channelAvatar);
      setChannelSaved(true);
      onChannelChanged();
      window.setTimeout(() => setChannelSaved(false), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save channel settings.");
    }
  };

  const removeChannel = async () => {
    const confirmed = await appConfirm(
      `Delete the Personal channel "${defaultChannelName}"? This permanently removes the channel from this profile. Its videos, collections, playlists and channel-specific settings may no longer be accessible. This action cannot be undone.`,
      "Delete Personal channel",
    );
    if (!confirmed) return;
    setError("");
    try {
      deleteChannel(ownerProfileId, channelId, mode);
      onChannelChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this channel.");
    }
  };

  if (!rules) return null;
  const updateRules = (patch: Partial<AccessTierRules>) => setRules(current => current ? { ...current, ...patch } : current);

  return <section className="rounded-xl border border-border bg-card/40 p-4">
    <div className="mb-3 flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => { setActiveChannel(ownerProfileId, channelId, mode); window.dispatchEvent(new Event("omnivid:channel-changed")); }} disabled={getActiveChannel(ownerProfileId, mode)?.id === channelId}><Settings2 className="mr-1 size-3.5" />Set this channel</Button><Button size="sm" variant="outline" onClick={() => window.location.assign("/channel-preview?kind=personal&ownerProfileId=" + encodeURIComponent(ownerProfileId) + "&channelId=" + encodeURIComponent(channelId) + "&mode=" + mode)}><Eye className="mr-1 size-3.5" />View channel</Button></div>
    <div className="mb-3 flex flex-wrap gap-2 border-b border-border pb-2" role="tablist" aria-label="Personal channel settings">
      <Button size="sm" variant={view === "channel" ? "default" : "ghost"} onClick={() => setView("channel")}><Settings2 className="mr-1 size-3.5" />Channel Settings</Button>
      <Button size="sm" variant={view === "subscription" ? "default" : "ghost"} onClick={() => setView("subscription")}><Crown className="mr-1 size-3.5" />Subscription Settings</Button>
      <Button size="sm" variant={view === "subscribers" ? "default" : "ghost"} onClick={() => setView("subscribers")}><Users className="mr-1 size-3.5" />Subscribers</Button>
      <Button size="sm" variant={view === "followers" ? "default" : "ghost"} onClick={() => setView("followers")}><UserPlus className="mr-1 size-3.5" />Followers</Button>
    </div>

    {view === "channel" ? <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2"><Settings2 className="size-4 text-primary" /><h3 className="text-sm font-semibold">Personal channel settings</h3><Badge variant="secondary">This channel only</Badge></div>
      <p className="text-xs text-muted-foreground">Changes apply only to the selected Personal channel.</p>
      <div className="flex flex-col gap-1.5"><Label htmlFor="personal-channel-name">Channel name</Label><Input id="personal-channel-name" value={channelName} onChange={event => setChannelName(event.target.value)} maxLength={60} /></div>
      <div className="flex flex-col gap-1.5"><Label>Channel display picture</Label><AvatarPicker value={channelAvatar} onChange={setChannelAvatar} compact /></div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">{channelSaved && <span className="text-xs text-muted-foreground">Saved</span>}<Button size="sm" onClick={saveChannel} disabled={!channelName.trim()}>Save channel settings</Button></div>
        <Button size="sm" variant="destructive" onClick={removeChannel}><Trash2 className="mr-1 size-3.5" />Delete this channel</Button>
      </div>
      <p className="text-xs text-muted-foreground">A profile must keep at least one Personal channel. Deletion requires confirmation.</p>
    </div> : view === "followers" ? <div className="rounded-lg border border-dashed border-border p-4">
      <div className="mb-1 flex items-center gap-2"><UserPlus className="size-4 text-primary" /><h3 className="text-sm font-semibold">Personal channel followers</h3></div>
      <p className="text-xs text-muted-foreground">People following this Personal channel. Following does not activate a subscription.</p><Badge variant="secondary">{followers.length} followers</Badge><div className="divide-y divide-border rounded-lg border border-border">{followers.map(item => <div key={item.id} className="flex items-center justify-between gap-3 px-3 py-2"><span className="text-sm">{profileNames.get(item.profileId) ?? "Profile " + item.profileId}</span><span className="text-xs text-muted-foreground">Followed {new Date(item.followedAt).toLocaleDateString()}</span></div>)}{followers.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">No followers yet.</p>}</div>
    </div> : view === "subscribers" ? <div className="rounded-lg border border-dashed border-border p-4">
      <div className="mb-1 flex items-center gap-2"><Users className="size-4 text-primary" /><h3 className="text-sm font-semibold">Personal channel subscribers</h3></div>
      <p className="text-xs text-muted-foreground">All subscriptions for this Personal channel. This local prototype is not an account-backed subscriber register.</p><Badge variant="secondary">{subscribers.filter(item => item.status === "active").length} active subscribers</Badge><div className="divide-y divide-border rounded-lg border border-border">{subscribers.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"><div><p className="text-sm font-medium">{profileNames.get(item.profileId) ?? "Profile " + item.profileId}</p><p className="text-xs text-muted-foreground">{item.tier === "free" ? "Free" : "Paid"} · Activated {new Date(item.activatedAt).toLocaleString()}</p></div><Badge variant={item.status === "active" ? "secondary" : "outline"}>{item.status}</Badge></div>)}{subscribers.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">No subscribers yet.</p>}</div><p className="text-xs text-muted-foreground">Paid subscriber activation and verified payment history remain unavailable until server payment integration is connected.</p>
    </div> : <>
      <div className="mb-2 flex items-center gap-2"><Crown className="size-4 text-primary" /><h3 className="text-sm font-semibold">Personal channel subscriptions</h3><Badge variant="secondary">Personal only</Badge></div>
      <p className="mb-3 text-xs text-muted-foreground">These subscription settings apply only to this Personal channel. They do not affect any Community channel or membership.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rules.freeEnabled} onChange={event => updateRules({ freeEnabled: event.target.checked })} />Free subscription enabled</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rules.paidEnabled} onChange={event => updateRules({ paidEnabled: event.target.checked })} />Paid subscription enabled</label>
        <div className="flex flex-col gap-1 sm:col-span-2"><Label>Paid subscription price (INR)</Label><Input type="number" min="0" step="1" value={rules.paidPrice} onChange={event => updateRules({ paidPrice: Number(event.target.value) })} disabled={!rules.paidEnabled} /></div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2">{saved && <span className="text-xs text-muted-foreground">Saved</span>}<Button size="sm" onClick={saveSubscriptions}><Save className="mr-1 size-3.5" />Save subscription settings</Button></div>
    </>}
  </section>;
}
