"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getChannelAccessRules } from "@/lib/channel-access";
import {
  activateFreeChannelAccess,
  listChannelAccessHolders,
  isChannelFollowed,
  requestChannelAccessCancellation,
  reconcileChannelAccess,
  requestPaidChannelAccess,
  toggleChannelFollow,
  type ChannelKind,
  type ChannelAccessRecord,
} from "@/lib/channel-engagement";

export function ChannelEngagementActions({
  profileId, channelId, kind,
}: { profileId: string; channelId: string; kind: ChannelKind }) {
  const [followed, setFollowed] = useState(false);
  const [access, setAccess] = useState<ChannelAccessRecord | undefined>();
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const rules = getChannelAccessRules(channelId)[kind === "personal" ? "subscriptions" : "memberships"];
  useEffect(() => {
    const accessRulesChanged = () => setRefresh(value => value + 1);
    window.addEventListener("omnvid:channel-access-changed", accessRulesChanged);
    return () => window.removeEventListener("omnvid:channel-access-changed", accessRulesChanged);
  }, []);

  useEffect(() => {
    reconcileChannelAccess(channelId, kind, rules.paidPrice, rules.freeEnabled, rules.paidEnabled);
    setFollowed(isChannelFollowed(profileId, channelId, kind));
    setAccess(listChannelAccessHolders(channelId, kind).find(record => record.profileId === profileId));
  }, [profileId, channelId, kind, refresh, rules.paidPrice, rules.freeEnabled, rules.paidEnabled]);

  const followLabel = kind === "personal" ? "Follow channel" : "Follow community";
  const accessLabel = kind === "personal" ? "Subscribe" : "Join community";
  const activateFree = () => {
    const result = activateFreeChannelAccess(profileId, channelId, kind, rules.freeEnabled && (!rules.paidEnabled || rules.paidPrice <= 0));
    setNotice(result.status === "activated" ? (kind === "personal" ? "Free subscription activated." : "Free membership activated.") : "Free access is disabled by this channel.");
    setRefresh(value => value + 1);
  };
  const requestPaid = () => {
    const result = requestPaidChannelAccess(rules.paidPrice, rules.paidEnabled);
    setNotice(result.status === "payment_required"
      ? `Payment integration is not connected. No charge was made and no paid access was activated. Current price: ₹${result.amount}/month.`
      : "Paid access is disabled or its monthly price is ₹0. Enable a positive paid price.");
  };
  const cancel = () => {
    const result = requestChannelAccessCancellation(profileId, channelId, kind);
    if (!result) return;
    setNotice(access?.status === "payment_required"
      ? "Pending payment cancelled. No charge was made and no access was activated."
      : result.within24Hours
        ? "Cancellation recorded within 24 hours of activation. Any refund must be processed and verified separately."
        : "Cancellation recorded. Access remains governed by the current calendar-month policy.");
    setRefresh(value => value + 1);
  };

  return <section className="flex flex-col gap-2 rounded-lg border border-border p-3">
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant={followed ? "secondary" : "outline"} onClick={() => { toggleChannelFollow(profileId, channelId, kind); setRefresh(value => value + 1); }}>
        {followed ? "Following" : followLabel}
      </Button>
      {access?.status === "payment_required" ? <><Badge variant="destructive">Payment required · ₹{access.monthlyPrice}/month</Badge><Button size="sm" variant="ghost" onClick={cancel}>{kind === "personal" ? "Cancel subscription" : "Leave membership"}</Button></> : access?.status === "active" ? <>
        <Badge variant="secondary">{kind === "personal" ? "Subscriber" : "Member"} · {access.tier}</Badge>
        <Button size="sm" variant="ghost" onClick={cancel} disabled={Boolean(access.cancelRequestedAt)}>{access.cancelRequestedAt ? "Cancellation scheduled" : kind === "personal" ? "Cancel subscription" : "Leave membership"}</Button>
      </> : <>
        {rules.freeEnabled && (!rules.paidEnabled || rules.paidPrice <= 0) && <Button size="sm" onClick={activateFree}>{accessLabel} free</Button>}
        {rules.paidEnabled && rules.paidPrice > 0 && <Button size="sm" variant="outline" onClick={requestPaid}>{accessLabel} · ₹{rules.paidPrice}/month</Button>}
      </>}
    </div>
    <p className="text-xs text-muted-foreground">Following is separate from subscription or membership. Only an explicit free activation grants free-tier access. Paid access is never granted until a verified payment is received by the server.</p>
    {notice && <p role="status" className="text-xs text-muted-foreground">{notice}</p>}
  </section>;
}
