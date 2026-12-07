"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ExternalLink, Lock, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/client-api";
import { useProfile } from "@/components/profile-provider";

interface Site { id: string; name: string; url: string; searchUrl?: string }
interface Status { eligible: boolean; enabled: boolean; unlocked: boolean; sites: Site[] }

export function AdultMode() {
  const { me } = useProfile();
  const [st, setSt] = useState<Status | null>(null);
  const [dob, setDob] = useState("");
  const [pin, setPin] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setSt(await apiFetch<Status>("/api/adult")); } catch { setSt(null); }
  }, []);
  useEffect(() => { if (me?.activeProfile) void load(); }, [me?.activeProfile, load]);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); setPin(""); await load(); }
    catch (e) { toast.error(e instanceof ApiError ? e.message : "Something went wrong"); setPin(""); }
    finally { setBusy(false); }
  };

  if (!me || me.mode !== "account" || !me.activeProfile) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Adult Mode needs an account and an adult profile.</div>;
  }
  if (!st) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;
  if (!st.eligible) {
    return <div className="mx-auto max-w-md p-8 text-center"><Lock className="mx-auto mb-2 size-6 text-muted-foreground" /><p className="text-sm text-muted-foreground">Adult Mode is not available for this profile.</p></div>;
  }

  if (!st.enabled) {
    return (
      <form className="mx-auto max-w-sm space-y-3 p-8" onSubmit={(e) => { e.preventDefault(); void run(() => apiFetch("/api/adult", "POST", { birthDate: dob, pin }), "Adult Mode enabled"); }}>
        <h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldAlert className="size-5" />Enable Adult Mode</h2>
        <p className="text-sm text-muted-foreground">For adults 18+. Enter your date of birth and choose a separate PIN. This is a self-declaration, not identity verification.</p>
        <Input type="date" aria-label="Date of birth" value={dob} onChange={(e) => setDob(e.target.value)} />
        <Input type="password" inputMode="numeric" maxLength={8} placeholder="Adult Mode PIN (4-8 digits)" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        <Button type="submit" disabled={busy || !dob || pin.length < 4}>Enable</Button>
      </form>
    );
  }

  if (!st.unlocked) {
    return (
      <form className="mx-auto max-w-sm space-y-3 p-8 text-center" onSubmit={(e) => { e.preventDefault(); void run(() => apiFetch("/api/adult/unlock", "POST", { pin })); }}>
        <Lock className="mx-auto size-6" />
        <h2 className="text-lg font-semibold">Adult Mode is locked</h2>
        <Input autoFocus type="password" inputMode="numeric" maxLength={8} aria-label="Adult Mode PIN" className="text-center tracking-[0.5em]" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        <div className="flex justify-center gap-2">
          <Button type="submit" disabled={busy || pin.length < 4}>Unlock</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => { if (window.confirm("Turn off Adult Mode and remove its PIN?")) void run(() => apiFetch("/api/adult", "DELETE"), "Adult Mode disabled"); }}>Disable</Button>
        </div>
      </form>
    );
  }

  const go = (s: Site) => {
    const url = q.trim() && s.searchUrl ? s.searchUrl.replace("{q}", encodeURIComponent(q.trim())) : s.url;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Adult Mode</h2>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => void run(() => apiFetch("/api/adult/lock", "POST", {}), "Locked")}><Lock className="size-4" />Lock now</Button>
      </div>
      {st.sites.length === 0 ? (
        <p className="max-w-xl text-sm text-muted-foreground">No sites configured. Add them in <code>lib/adult-sites.ts</code> and redeploy.</p>
      ) : (
        <>
          <Input placeholder="Search text (used by sites that support search)" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-md" />
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {st.sites.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
                <span className="truncate font-medium">{s.name}</span>
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => go(s)}><ExternalLink className="size-4" />{q.trim() && s.searchUrl ? "Search" : "Open"}</Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
