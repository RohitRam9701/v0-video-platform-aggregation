"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, QrCode, RefreshCw, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import QRCode from "qrcode";
import {
  loginWithPhone,
  loginWithQr,
  type QrLoginController,
} from "@/lib/native-storage/telegram-mtproto";

interface TelegramLoginProps {
  open: boolean;
  apiId: string;
  apiHash: string;
  onLoggedIn: (session: string) => void;
  onOpenChange: (open: boolean) => void;
}

export function TelegramLogin({
  open,
  apiId,
  apiHash,
  onLoggedIn,
  onOpenChange,
}: TelegramLoginProps) {
  const [mode, setMode] = useState<"qr" | "phone">("qr");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrExpires, setQrExpires] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const controllerRef = useRef<QrLoginController | null>(null);
  const cancelRef = useRef(false);

  const stopQr = useCallback(() => {
    cancelRef.current = true;
    if (controllerRef.current) controllerRef.current.cancelled = true;
    if (controllerRef.current?.wake) controllerRef.current.wake();
    controllerRef.current = null;
  }, []);

  useEffect(() => {
    if (!open) {
      stopQr();
      setQrUrl(null);
      setBusy(false);
      setError("");
      setPhone("");
      setCode("");
      setPassword("");
      return;
    }
    if (mode !== "qr") return;
    setBusy(true);
    setError("");
    setQrUrl(null);
    cancelRef.current = false;
    const controller: QrLoginController = { cancelled: false, wake: null };
    controllerRef.current = controller;

    (async () => {
      try {
        const result = await loginWithQr(
          apiId,
          apiHash,
          (url, expiresMs) => {
            setQrUrl(url);
            setQrExpires(expiresMs);
            QRCode.toDataURL(url, { width: 240, margin: 1 })
              .then((dataUrl) => setQrUrl(dataUrl))
              .catch(() => setQrUrl(url));
          },
          controller,
        );
        if (result.needPassword) {
          setError("This account needs a password (2FA). Use phone login instead.");
          return;
        }
        if (result.session) {
          onLoggedIn(result.session);
        }
      } catch (err: any) {
        if (err?.cancelled) {
          // user cancelled
        } else {
          setError(err instanceof Error ? err.message : "QR login failed.");
        }
      } finally {
        setBusy(false);
        controllerRef.current = null;
      }
    })();

    return () => {
      stopQr();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, apiId, apiHash]);

  // Refresh the QR a little before expiry.
  useEffect(() => {
    if (mode !== "qr" || !qrExpires || busy) return;
    const remaining = qrExpires - Date.now();
    if (remaining <= 5000) {
      // The login loop auto-refreshes; nothing to do here.
    }
  }, [qrExpires, mode, busy]);

  const handlePhoneLogin = async () => {
    setError("");
    if (!phone.trim()) {
      setError("Enter your phone number.");
      return;
    }
    setBusy(true);
    try {
      const result = await loginWithPhone(
        apiId,
        apiHash,
        async () => phone.trim(),
        async () => code.trim(),
        async () => password,
      );
      if (result.needPassword && !password) {
        setError("Enter your Telegram password (2FA).");
        setBusy(false);
        return;
      }
      if (result.session) {
        onLoggedIn(result.session);
      } else {
        setError("Login did not complete. Check your code/password.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Phone login failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="size-5 text-primary" />
            Log in to Telegram
          </DialogTitle>
          <DialogDescription>
            Log in with your own Telegram account. Your videos will be stored in a private channel
            on your account — unlimited total storage, 2 GB per file.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="inline-flex rounded-lg border border-border p-0.5">
            <Button
              type="button"
              size="sm"
              variant={mode === "qr" ? "default" : "ghost"}
              onClick={() => setMode("qr")}
              className="gap-1.5"
            >
              <QrCode className="size-3.5" /> QR code
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === "phone" ? "default" : "ghost"}
              onClick={() => setMode("phone")}
              className="gap-1.5"
            >
              <Smartphone className="size-3.5" /> Phone
            </Button>
          </div>

          {mode === "qr" ? (
            <div className="flex flex-col items-center gap-3">
              {busy && !qrUrl ? (
                <div className="flex flex-col items-center gap-2 py-8 text-muted-foreground">
                  <Loader2 className="size-6 animate-spin" />
                  <span className="text-sm">Generating QR code…</span>
                </div>
              ) : qrUrl ? (
                <img
                  src={qrUrl}
                  alt="Telegram login QR code"
                  className="size-56 rounded-lg border border-border bg-white p-2"
                />
              ) : null}
              <p className="text-center text-xs text-muted-foreground">
                Scan this QR code with your Telegram app to log in. Keep this dialog open until it
                confirms.
              </p>
              {qrExpires && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => {
                    // Force a refresh by re-running the effect.
                    setQrUrl(null);
                    setBusy(true);
                    cancelRef.current = false;
                    controllerRef.current = { cancelled: false, wake: null };
                    // Re-trigger by toggling a no-op state via remount key.
                    setMode("qr");
                  }}
                >
                  <RefreshCw className="size-3.5" /> Refresh QR
                </Button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="tg-phone">Phone number</Label>
                <Input
                  id="tg-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 9876543210"
                  onKeyDown={(e) => e.key === "Enter" && handlePhoneLogin()}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="tg-code">Code</Label>
                <Input
                  id="tg-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="5-digit code"
                  inputMode="numeric"
                  onKeyDown={(e) => e.key === "Enter" && handlePhoneLogin()}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="tg-pwd">Password (2FA, if enabled)</Label>
                <Input
                  id="tg-pwd"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="optional"
                />
              </div>
              <Button onClick={handlePhoneLogin} disabled={busy || !phone.trim()}>
                {busy ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Verifying…
                  </>
                ) : (
                  "Log in"
                )}
              </Button>
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
