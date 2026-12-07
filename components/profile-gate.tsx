"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Lock, UserRound } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/client-api";
import { useProfile, type ClientProfile } from "@/components/profile-provider";

const AVATARS = ["🙂", "😎", "🧑‍🎓", "👩‍💻", "🧒", "👧", "🦊", "🐼", "🚀", "🎮"];

/** Full-screen picker shown only when signed in without an unlocked profile. Guests never see it. */
export function ProfileGate() {
  const { me, refresh } = useProfile();
  const [target, setTarget] = useState<ClientProfile | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [newPin, setNewPin] = useState("");

  if (!me || me.mode !== "account" || me.activeProfile) return null;

  const first = me.profiles.length === 0;

  async function select(p: ClientProfile, withPin?: string) {
    setBusy(true); setError(null);
    try {
      await apiFetch("/api/profiles/select", "POST", { profileId: p.id, pin: withPin });
      setPin(""); setTarget(null);
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong");
      setPin("");
    } finally { setBusy(false); }
  }

  async function createFirst() {
    setBusy(true); setError(null);
    try {
      await apiFetch("/api/profiles", "POST", { name, kind: "adult", avatar, pin: newPin || undefined });
      await refresh();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Something went wrong"); }
    finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-4 backdrop-blur">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
        {first ? (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Create your owner profile</h2>
            <p className="text-sm text-muted-foreground">
              This adult profile manages the family. You can add child and teen profiles later.
            </p>
            <Input placeholder="Name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              {AVATARS.map((a) => (
                <button key={a} onClick={() => setAvatar(a)} aria-label={`Avatar ${a}`}
                  className={`size-10 rounded-full border text-xl ${avatar === a ? "border-primary bg-primary/10" : "border-border"}`}>{a}</button>
              ))}
            </div>
            <Input placeholder="Optional PIN (4-8 digits)" inputMode="numeric" type="password" maxLength={8} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))} />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button disabled={busy || !name.trim() || (newPin.length > 0 && newPin.length < 4)} onClick={createFirst}>Create profile</Button>
            </div>
          </div>
        ) : target ? (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void select(target, pin); }}>
            <div className="text-center">
              <div className="text-5xl">{target.avatar}</div>
              <h2 className="mt-2 text-lg font-semibold">{target.name}</h2>
              <p className="text-sm text-muted-foreground">Enter PIN to continue</p>
            </div>
            <Input autoFocus type="password" inputMode="numeric" maxLength={8} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="text-center tracking-[0.5em]" aria-label="PIN" />
            {error && <p className="text-center text-sm text-destructive">{error}</p>}
            <div className="flex justify-center gap-2">
              <Button type="submit" disabled={busy || pin.length < 4}>Unlock</Button>
              <Button type="button" variant="ghost" onClick={() => { setTarget(null); setError(null); setPin(""); }}>Back</Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <h2 className="text-center text-xl font-semibold">Who&apos;s watching?</h2>
            <div className="grid grid-cols-2 gap-3">
              {me.profiles.map((p) => (
                <button key={p.id} disabled={busy}
                  onClick={() => (p.hasPin ? (setTarget(p), setError(null)) : void select(p))}
                  className="flex flex-col items-center gap-1 rounded-xl border border-border p-4 hover:bg-accent">
                  <span className="text-4xl">{p.avatar}</span>
                  <span className="font-medium">{p.name}</span>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    {p.hasPin && <Lock className="size-3" />}{p.kind === "adult" ? (p.role === "owner" ? "Owner" : "Adult") : p.kind === "teen" ? "Teen" : "Child"}
                  </span>
                </button>
              ))}
            </div>
            {error && <p className="text-center text-sm text-destructive">{error}</p>}
            <div className="flex justify-between text-xs text-muted-foreground">
              <Link href="/" className="flex items-center gap-1 hover:underline"><UserRound className="size-3" />Account: signed in</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
