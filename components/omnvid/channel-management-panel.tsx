"use client";

import { useEffect, useState } from "react";
import { Crown, Save, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { getChannelAccessRules, updateChannelAccessRules, type AccessTierRules } from "@/lib/channel-access";

export function ChannelManagementPanel({ channelId }: { ownerProfileId: string; channelId: string; defaultChannelName: string }) {
  const [rules, setRules] = useState<AccessTierRules | null>(null);
  const [saved, setSaved] = useState(false);
  const [view, setView] = useState<"settings" | "subscribers">("settings");
  useEffect(() => {
    const load = () => setRules(getChannelAccessRules(channelId).subscriptions);
    load();
    window.addEventListener("omnvid:channel-access-changed", load);
    return () => window.removeEventListener("omnvid:channel-access-changed", load);
  }, [channelId]);
  const save = () => {
    if (!rules) return;
    const current = getChannelAccessRules(channelId);
    updateChannelAccessRules(channelId, { ...current, subscriptions: rules });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };
  if (!rules) return null;
  const update = (patch: Partial<AccessTierRules>) => setRules(current => current ? { ...current, ...patch } : current);
  return <section className="rounded-xl border border-border bg-card/40 p-4">
    <div className="mb-3 flex flex-wrap gap-2 border-b border-border pb-2">
      <Button size="sm" variant={view === "settings" ? "default" : "ghost"} onClick={() => setView("settings")}><Crown className="mr-1 size-3.5" />Settings</Button>
      <Button size="sm" variant={view === "subscribers" ? "default" : "ghost"} onClick={() => setView("subscribers")}><Users className="mr-1 size-3.5" />Subscribers</Button>
    </div>
    {view === "subscribers" ? <div className="rounded-lg border border-dashed border-border p-4">
      <div className="mb-1 flex items-center gap-2"><Users className="size-4 text-primary" /><h3 className="text-sm font-semibold">Personal channel subscribers</h3></div>
      <p className="text-xs text-muted-foreground">Subscriber records will appear here for this Personal channel only. Subscriber accounts, subscription status and payment history are not connected yet, so no subscriber list can be verified or displayed at this stage.</p>
      <p className="mt-2 text-xs text-muted-foreground">This section is independent from every Community channel and its members.</p>
    </div> : <>
    <div className="mb-2 flex items-center gap-2"><Crown className="size-4 text-primary" /><h3 className="text-sm font-semibold">Personal channel subscriptions</h3><Badge variant="secondary">Personal only</Badge></div>
    <p className="mb-3 text-xs text-muted-foreground">These subscription settings apply only to this personal channel. They do not affect any Community channel or membership.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rules.freeEnabled} onChange={event => update({ freeEnabled: event.target.checked })} />Free subscription enabled</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rules.paidEnabled} onChange={event => update({ paidEnabled: event.target.checked })} />Paid subscription enabled</label>
      <div className="flex flex-col gap-1 sm:col-span-2"><Label>Paid subscription price (INR)</Label><Input type="number" min="0" step="1" value={rules.paidPrice} onChange={event => update({ paidPrice: Number(event.target.value) })} disabled={!rules.paidEnabled} /></div>
    </div>
    <div className="mt-3 flex justify-end items-center gap-2">{saved && <span className="text-xs text-muted-foreground">Saved</span>}<Button size="sm" onClick={save}><Save className="mr-1 size-3.5" />Save personal settings</Button></div>
    </>}
  </section>;
}
