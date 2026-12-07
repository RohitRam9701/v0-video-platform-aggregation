"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Lock, Trash2, UserPlus, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/client-api";
import { useProfile, type ClientProfile } from "@/components/profile-provider";

type Kind = "adult" | "teen" | "child";
const KIND_LABEL: Record<Kind, string> = { adult: "Adult", teen: "Teen (13+)", child: "Child" };
const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm";

export function FamilyManager({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { me, refresh } = useProfile();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("child");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const isOwner = !!me?.isOwner;
  const self = me?.activeProfile;

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); toast.success(ok); await refresh(); }
    catch (e) { toast.error(e instanceof ApiError ? e.message : "Something went wrong"); }
    finally { setBusy(false); }
  }

  const add = () => run(async () => {
    await apiFetch("/api/profiles", "POST", { name, kind, pin: pin || undefined });
    setName(""); setPin("");
  }, "Profile added");

  const setProfilePin = (p: ClientProfile) => {
    const v = window.prompt(`New PIN for ${p.name} (4-8 digits). Leave empty to remove the PIN.`);
    if (v === null) return;
    return run(() => apiFetch(`/api/profiles/${p.id}`, "PATCH", { pin: v === "" ? null : v }), v === "" ? "PIN removed" : "PIN updated");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Family profiles</DialogTitle>
          <DialogDescription>Child profiles can only use child-safe workspaces and cannot add custom videos. Rules are enforced on the server.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2">
          {me?.profiles.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
              <span className="text-2xl">{p.avatar}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-medium">{p.name}{p.id === self?.id && <Badge variant="secondary" className="text-[10px]">You</Badge>}{p.role === "owner" && <Badge className="text-[10px]">Owner</Badge>}</div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">{p.hasPin && <Lock className="size-3" />}{KIND_LABEL[p.kind]}</div>
              </div>
              {(isOwner || p.id === self?.id) && (
                <Button variant="ghost" size="icon-sm" aria-label={`Set PIN for ${p.name}`} disabled={busy} onClick={() => void setProfilePin(p)}><KeyRound className="size-4" /></Button>
              )}
              {isOwner && p.role !== "owner" && (
                <>
                  <select className={sel} aria-label={`Type of ${p.name}`} value={p.kind} disabled={busy}
                    onChange={(e) => void run(() => apiFetch(`/api/profiles/${p.id}`, "PATCH", { kind: e.target.value }), "Profile updated")}>
                    {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                  </select>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${p.name}`} disabled={busy}
                    onClick={() => { if (window.confirm(`Delete ${p.name} and all their saved videos and sections?`)) void run(() => apiFetch(`/api/profiles/${p.id}`, "DELETE"), "Profile deleted"); }}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
        {isOwner ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Input className="min-w-32 flex-1" placeholder="New profile name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            <select className={sel} value={kind} onChange={(e) => setKind(e.target.value as Kind)} aria-label="Profile type">
              {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </select>
            <Input className="w-28" placeholder="PIN (opt.)" type="password" inputMode="numeric" maxLength={8} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
            <Button disabled={busy || !name.trim() || (pin.length > 0 && pin.length < 4)} onClick={() => void add()} className="gap-1.5"><UserPlus className="size-4" />Add</Button>
          </div>
        ) : (
          <p className="border-t border-border pt-3 text-xs text-muted-foreground">Only the adult owner profile can add, remove or change profiles.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
