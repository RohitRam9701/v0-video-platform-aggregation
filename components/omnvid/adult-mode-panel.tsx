"use client";

import { useCallback, useEffect, useState } from "react";
import { EyeOff, Lock, Search, ShieldCheck, ShieldX, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  disableAdultMode,
  enableAdultMode,
  getAdultStatus,
  lockAdultMode,
  verifyAdultPin,
  type AdultStatus,
} from "@/lib/adult-mode";
import { validAdultSites, siteLink, filterSitesByCategory, type AdultSite } from "@/lib/adult-sites";
import { ADULT_CATEGORIES, adultCategoryById } from "@/lib/adult-categories";

export function AdultModePanel() {
  const { activeProfile } = useOmnvid();
  const profileId = activeProfile.id;

  const [status, setStatus] = useState<AdultStatus>(() => getAdultStatus(profileId));
  const [dob, setDob] = useState("");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [enableError, setEnableError] = useState<string | null>(null);
  const [unlockPin, setUnlockPin] = useState("");
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  const refresh = useCallback(() => {
    setStatus(getAdultStatus(profileId));
    // Let the shell know the mode state changed so it can switch views.
    window.dispatchEvent(new Event("omnvid:adult-status-change"));
  }, [profileId]);

  // Refresh when the profile changes, and periodically so the unlock expires on time.
  useEffect(() => {
    refresh();
    setDob("");
    setPin("");
    setConfirm("");
    setUnlockPin("");
    setEnableError(null);
    setUnlockError(null);
    setCategory("all");
  }, [refresh]);

  useEffect(() => {
    const timer = setInterval(refresh, 60_000);
    return () => clearInterval(timer);
  }, [refresh]);

  const handleEnable = async () => {
    setEnableError(null);
    if (pin !== confirm) {
      setEnableError("PINs do not match.");
      return;
    }
    setBusy(true);
    try {
      await enableAdultMode(profileId, dob, pin);
      refresh();
    } catch (error) {
      setEnableError(error instanceof Error ? error.message : "Could not enable Adult Mode.");
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async () => {
    setUnlockError(null);
    setBusy(true);
    try {
      await verifyAdultPin(profileId, unlockPin);
      refresh();
    } catch (error) {
      setUnlockError(error instanceof Error ? error.message : "Could not unlock.");
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = () => {
    if (!window.confirm("Disable Adult Mode? This deletes the PIN and date of birth.")) return;
    disableAdultMode(profileId);
    refresh();
  };

  const handleLock = () => {
    lockAdultMode(profileId);
    refresh();
  };

  // Not eligible (child profile) — the tab normally won't appear, but guard anyway.
  if (!status.eligible) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 p-8 text-center">
        <ShieldX className="size-8 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">Adult Mode is not available</p>
        <p className="text-xs text-muted-foreground">
          Adult Mode is only available to adult (non-child) profiles.
        </p>
      </div>
    );
  }

  const sites = validAdultSites();
  const byCategory = filterSitesByCategory(sites, category);
  const filtered = query.trim()
    ? byCategory.filter((site) =>
        site.name.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : byCategory;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 lg:p-6">
      <header className="flex items-center gap-3">
        <ShieldCheck className="size-6 text-primary" aria-hidden="true" />
        <div>
          <h1 className="text-lg font-semibold text-foreground">Adult Mode</h1>
          <p className="text-xs text-muted-foreground">
            A separate, gated area for adult sites. Requires an 18+ date of birth and a
            dedicated PIN. Sites open on their own websites.
          </p>
        </div>
      </header>

      {/* Status card */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span className={`flex items-center gap-2 ${status.enabled ? "text-foreground" : "text-muted-foreground"}`}>
            <span className={`size-2 rounded-full ${status.enabled ? "bg-green-500" : "bg-muted-foreground"}`} />
            {status.enabled ? "Enabled" : "Not enabled"}
          </span>
          <span className={`flex items-center gap-2 ${status.unlocked ? "text-foreground" : "text-muted-foreground"}`}>
            <Lock className="size-3.5" />
            {status.unlocked ? "Unlocked" : status.enabled ? "Locked" : "—"}
          </span>
          {status.lockedUntil && (
            <span className="text-xs text-destructive">
              Locked until {new Date(status.lockedUntil).toLocaleTimeString()}
            </span>
          )}
        </div>
      </div>

      {/* Enable flow */}
      {!status.enabled && (
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Enable Adult Mode</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Confirm you are 18 or older and choose a 4–8 digit PIN. The date of birth is a
            self-declaration, not a real age check.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">Date of birth</span>
              <Input
                type="date"
                value={dob}
                onChange={(event) => setDob(event.target.value)}
                max={new Date().toISOString().slice(0, 10)}
                className="h-10"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">PIN (4–8 digits)</span>
              <Input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
                className="h-10"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">Confirm PIN</span>
              <Input
                type="password"
                inputMode="numeric"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value.replace(/\D/g, "").slice(0, 8))}
                className="h-10"
              />
            </label>
          </div>
          {enableError && <p className="mt-3 text-xs text-destructive">{enableError}</p>}
          <div className="mt-4">
            <Button onClick={handleEnable} disabled={busy || !dob || !pin}>
              Enable Adult Mode
            </Button>
          </div>
        </section>
      )}

      {/* Unlock flow */}
      {status.enabled && !status.unlocked && (
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Unlock Adult Mode</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Adult Mode is locked. Enter the PIN to unlock it for 30 minutes.
          </p>
          <div className="flex max-w-xs gap-2">
            <Input
              type="password"
              inputMode="numeric"
              placeholder="Enter PIN"
              value={unlockPin}
              onChange={(event) => setUnlockPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
              className="h-10"
              onKeyDown={(event) => event.key === "Enter" && handleUnlock()}
            />
            <Button onClick={handleUnlock} disabled={busy || !unlockPin}>
              Unlock
            </Button>
          </div>
          {unlockError && <p className="mt-3 text-xs text-destructive">{unlockError}</p>}
          <div className="mt-4 flex gap-2">
            <Button variant="outline" size="sm" onClick={handleLock}>
              Lock now
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDisable}>
              Disable
            </Button>
          </div>
        </section>
      )}

      {/* Unlocked: site browser */}
      {status.enabled && status.unlocked && (
        <section className="rounded-xl border border-border bg-card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">Adult sites</h2>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleLock}>
                <EyeOff className="size-3.5" />
                Lock now
              </Button>
              <Button variant="destructive" size="sm" onClick={handleDisable}>
                Disable
              </Button>
            </div>
          </div>

          <div className="relative mb-4 max-w-md">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search sites"
              aria-label="Search adult sites"
              className="h-10 pl-9"
            />
          </div>

          {/* Category filter */}
          <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            {ADULT_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  aria-pressed={active}
                  className={
                    "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors " +
                    (active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:text-foreground")
                  }
                >
                  <span
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  {cat.label}
                </button>
              );
            })}
          </div>

          {sites.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
              <p className="text-sm font-medium text-foreground">No sites configured</p>
              <p className="max-w-md text-xs text-muted-foreground">
                The adult site list is empty. Add entries to{" "}
                <code className="rounded bg-muted px-1">lib/adult-sites.ts</code> (an{" "}
                <code className="rounded bg-muted px-1">ADULT_SITES</code> array) and they will
                appear here once Adult Mode is enabled and unlocked.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {category !== "all"
                ? `No sites in the “${ADULT_CATEGORIES.find((c) => c.id === category)?.label ?? category}” category.`
                : `No sites match “${query}”.`}
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((site) => (
                <SiteCard key={site.id} site={site} query={query} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function SiteCard({ site, query }: { site: AdultSite; query: string }) {
  const href = siteLink(site, query);
  const cats = (site.categories ?? [])
    .map((id) => adultCategoryById(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
      <div className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-destructive" aria-hidden="true" />
        <span className="truncate text-sm font-medium text-foreground">{site.name}</span>
      </div>
      {cats.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {cats.map((cat) => (
            <span
              key={cat.id}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
            >
              <span
                className="size-1 rounded-full"
                style={{ backgroundColor: cat.color }}
                aria-hidden="true"
              />
              {cat.label}
            </span>
          ))}
        </div>
      )}
      <p className="truncate text-xs text-muted-foreground">{site.url}</p>
      <Button asChild size="sm" variant="outline" className="mt-1 justify-start gap-1.5">
        <a href={href} target="_blank" rel="noopener noreferrer">
          Open site
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </Button>
    </li>
  );
}
