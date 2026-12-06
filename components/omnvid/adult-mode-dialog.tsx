"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck, ShieldOff, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  activateAdultMode,
  canAdultMode,
  deactivateAdultMode,
  isAdultModeEnabled,
  type Profile,
} from "@/lib/profile-store";

export function AdultModeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeProfile, activeWorkspace, refresh } = useOmnvid();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [pin, setPin] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  const allowed = canAdultMode(activeProfile, activeWorkspace);
  const enabled = isAdultModeEnabled(activeProfile);

  useEffect(() => {
    if (open) {
      setStep(1);
      setPin("");
      setConfirmed(false);
      setError("");
    }
  }, [open]);

  const handleActivate = async () => {
    setError("");
    if (!canAdultMode(activeProfile, activeWorkspace)) {
      setError("Adult Mode is not available for this profile or workspace.");
      return;
    }
    if (!pin) {
      setError("Enter your PIN to continue.");
      return;
    }
    try {
      await activateAdultMode(activeProfile.id, activeWorkspace, pin);
      setStep(3);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Activation failed.");
    }
  };

  const handleDeactivate = () => {
    deactivateAdultMode(activeProfile.id);
    setStep(1);
    refresh();
    onOpenChange(false);
  };

  const notAllowedReason = (profile: Profile) => {
    if (profile.isChild) return "Child profiles cannot access Adult Mode.";
    if (activeWorkspace !== "entertainment")
      return "Adult Mode is only available inside the Entertainment & Media workspace.";
    return "Adult Mode is not available.";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="size-5 text-destructive" />
            Adult Mode
          </DialogTitle>
          <DialogDescription>
            Adult content is accessible exclusively within eligible Entertainment workspaces and is
            enforced at the profile level. Activation requires a PIN.
          </DialogDescription>
        </DialogHeader>

        {!allowed && !enabled ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
              <ShieldOff className="size-4 mt-0.5 shrink-0 text-destructive" />
              <p className="text-sm text-destructive">{notAllowedReason(activeProfile)}</p>
            </div>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        ) : enabled ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
              <ShieldCheck className="size-4 mt-0.5 shrink-0 text-emerald-500" />
              <div className="flex flex-col">
                <p className="text-sm font-medium">Adult Mode is active for this profile.</p>
                <p className="text-xs text-muted-foreground">
                  Adult content is visible inside the Entertainment workspace for this profile only.
                </p>
              </div>
            </div>
            <Button variant="outline" className="border-destructive/40 text-destructive" onClick={handleDeactivate}>
              <ShieldOff className="size-4" />
              Deactivate Adult Mode
            </Button>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Step 1: warning */}
            {step === 1 && (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-2 rounded-lg border border-border bg-card/40 p-3">
                  <Eye className="size-4 mt-0.5 shrink-0 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Enabling Adult Mode reveals an adult content directory inside the Entertainment
                    workspace for <strong>{activeProfile.name}</strong>. This is profile-scoped and
                    must be deliberate.
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button onClick={() => setStep(2)}>
                    Continue
                    <Eye className="size-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: confirmation */}
            {step === 2 && (
              <div className="flex flex-col gap-3">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="size-4 mt-0.5 rounded"
                  />
                  I confirm I want to enable Adult Mode for this profile in the Entertainment
                  workspace.
                </label>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="adult-pin">Enter your PIN to confirm</Label>
                  <Input
                    id="adult-pin"
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Profile PIN"
                  />
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setStep(1)}>
                    Back
                  </Button>
                  <Button onClick={handleActivate} disabled={!confirmed}>
                    <ShieldCheck className="size-4" />
                    Activate
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: success */}
            {step === 3 && (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                  <ShieldCheck className="size-4 mt-0.5 shrink-0 text-emerald-500" />
                  <p className="text-sm font-medium">Adult Mode is now active.</p>
                </div>
                <Button onClick={() => onOpenChange(false)}>Done</Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
