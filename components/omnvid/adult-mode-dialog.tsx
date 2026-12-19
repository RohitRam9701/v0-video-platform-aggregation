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
  disableAdultMode,
  enableAdultMode,
  getAdultStatus,
  hasSavedAdultCredentials,
  isAdultEligible,
  reEnableAdultMode,
} from "@/lib/adult-mode";

type Step = "warning" | "dob-pin" | "success" | "not-allowed" | "enabled" | "re-enable";

export function AdultModeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeProfile, refresh } = useOmnvid();
  const [step, setStep] = useState<Step>("warning");
  const [birthDate, setBirthDate] = useState("");
  const [pin, setPin] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    const status = getAdultStatus(activeProfile.id);
    if (!status.eligible) {
      setStep("not-allowed");
    } else if (status.enabled) {
      setStep("enabled");
    } else if (status.hasSavedCredentials) {
      setStep("re-enable");
    } else {
      setStep("warning");
    }
  }, [open, activeProfile.id]);

  const eligible = isAdultEligible(activeProfile.id);

  const handleEnable = async () => {
    setError("");
    if (!birthDate) {
      setError("Enter your date of birth.");
      return;
    }
    if (!pin) {
      setError("Enter a 4-8 digit PIN.");
      return;
    }
    try {
      await enableAdultMode(activeProfile.id, birthDate, pin);
      setStep("success");
      refresh();
      // Let the shell re-read the Unrestricted Mode status so the main frame
      // switches to the Unrestricted Mode layout immediately.
      window.dispatchEvent(new Event("omnvid:adult-status-change"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Activation failed.");
    }
  };

  const handleReEnable = async () => {
    setError("");
    try {
      await reEnableAdultMode(activeProfile.id, pin);
      setStep("success");
      refresh();
      window.dispatchEvent(new Event("omnvid:adult-status-change"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Activation failed.");
    }
  };

  const handleDisable = () => {
    disableAdultMode(activeProfile.id);
    setStep("warning");
    refresh();
    window.dispatchEvent(new Event("omnvid:adult-status-change"));
    onOpenChange(false);
  };

  const notAllowedReason = () => {
    if (activeProfile.isChild) return "Child profiles cannot access Unrestricted Mode.";
    return "Unrestricted Mode is not available for this profile.";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="size-5 text-destructive" />
            Unrestricted Mode
          </DialogTitle>
          <DialogDescription>
            Unrestricted Mode is a global, profile-scoped toggle. It currently uses a self-declared date of birth (not actual age verification) and a separate 4-8 digit PIN. Only eligible (non-child) profiles can enable it.
          </DialogDescription>
        </DialogHeader>

        {!eligible ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
              <ShieldOff className="size-4 mt-0.5 shrink-0 text-destructive" />
              <p className="text-sm text-destructive">{notAllowedReason()}</p>
            </div>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        ) : step === "enabled" ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
              <ShieldCheck className="size-4 mt-0.5 shrink-0 text-emerald-500" />
              <div className="flex flex-col">
                <p className="text-sm font-medium">Unrestricted Mode is active for this profile.</p>
                <p className="text-xs text-muted-foreground">
                  Unrestricted content is visible for this profile only, across the whole app.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              className="border-destructive/40 text-destructive"
              onClick={handleDisable}
            >
              <ShieldOff className="size-4" />
              Turn off Unrestricted Mode
            </Button>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {step === "warning" && (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-2 rounded-lg border border-border bg-card/40 p-3">
                  <Eye className="size-4 mt-0.5 shrink-0 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Enabling Unrestricted Mode reveals an Unrestricted content area for{" "}
                    <strong>{activeProfile.name}</strong> across the whole app. This is
                    profile-scoped and must be deliberate.
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button onClick={() => setStep("dob-pin")}>
                    Continue
                    <Eye className="size-4" />
                  </Button>
                </div>
              </div>
            )}

            {step === "dob-pin" && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="adult-dob">Date of birth (18+ required)</Label>
                  <Input
                    id="adult-dob"
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="adult-pin">Unrestricted Mode PIN (4-8 digits)</Label>
                  <Input
                    id="adult-pin"
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="4-8 digits"
                  />
                </div>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="size-4 mt-0.5 rounded"
                  />
                  I confirm I am 18 or older and want to enable Unrestricted Mode for this profile.
                </label>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setStep("warning")}>
                    Back
                  </Button>
                  <Button onClick={handleEnable} disabled={!confirmed}>
                    <ShieldCheck className="size-4" />
                    Activate
                  </Button>
                </div>
              </div>
            )}

            {step === "re-enable" && (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-2 rounded-lg border border-border bg-card/40 p-3">
                  <EyeOff className="size-4 mt-0.5 shrink-0 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Unrestricted Mode is turned off but your date of birth and PIN are saved. Enter your PIN
                    to re-enable it.
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="adult-repin">Unrestricted Mode PIN</Label>
                  <Input
                    id="adult-repin"
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="4-8 digits"
                  />
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleReEnable} disabled={!pin}>
                    <ShieldCheck className="size-4" />
                    Re-enable
                  </Button>
                </div>
              </div>
            )}

            {step === "success" && (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                  <ShieldCheck className="size-4 mt-0.5 shrink-0 text-emerald-500" />
                  <p className="text-sm font-medium">Unrestricted Mode is now active.</p>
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
