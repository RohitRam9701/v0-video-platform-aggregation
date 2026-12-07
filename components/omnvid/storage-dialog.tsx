"use client";

import { useCallback, useEffect, useState } from "react";
import { Cloud, Loader2, QrCode, RefreshCw, Server, CheckCircle2, XCircle, HardDrive } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import {
  getActiveProviderId,
  getProviderValues,
  listStorageProviders,
  setActiveProvider,
  setProviderValues,
  getProvider,
} from "@/lib/native-storage/registry";
import { TelegramLogin } from "@/components/omnvid/telegram-login";
import { clearMtprotoClient } from "@/lib/native-storage/telegram-mtproto";
import type { StorageProvider, StorageTestResult } from "@/lib/native-storage/types";

export function StorageDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeProfile } = useOmnvid();
  const profileId = activeProfile.id;
  const providers = listStorageProviders();

  const [activeId, setActiveId] = useState<string>(() => getActiveProviderId(profileId));
  const [values, setValues] = useState<Record<string, string>>(() =>
    getProviderValues(profileId, activeId),
  );
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<StorageTestResult | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

  // Re-read the active provider when the dialog opens or profile changes.
  useEffect(() => {
    if (!open) return;
    setActiveId(getActiveProviderId(profileId));
  }, [open, profileId]);

  const provider = getProvider(activeId);

  const refreshValues = useCallback(() => {
    setValues(getProviderValues(profileId, activeId));
  }, [profileId, activeId]);

  useEffect(() => {
    if (open) refreshValues();
  }, [open, refreshValues]);

  const handleSelectProvider = (id: string) => {
    setActiveId(id);
    setTestResult(null);
  };

  const handleSave = () => {
    setProviderValues(profileId, activeId, values);
    setActiveProvider(profileId, activeId);
    onOpenChange(false);
  };

  const handleLoggedIn = (session: string) => {
    setValues((prev) => ({ ...prev, session }));
    setTestResult({ ok: true, message: "Logged in to Telegram." });
    setLoginOpen(false);
  };

  const handleLogout = async () => {
    await clearMtprotoClient();
    setValues((prev) => {
      const next = { ...prev };
      delete next.session;
      return next;
    });
    setTestResult(null);
  };

  const handleTest = async () => {
    if (!provider) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await provider.test(values);
      setTestResult(result);
    } catch (error) {
      setTestResult({
        ok: false,
        message: error instanceof Error ? error.message : "Test failed.",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Cloud className="size-5 text-primary" />
            Video storage
          </DialogTitle>
          <DialogDescription>
            Choose where your uploaded videos are stored. You own no server — pick a cloud
            drive (Telegram, WebDAV) or keep them in this browser. Videos stay active and
            playable in the app no matter which backend you choose.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {/* Provider picker */}
          <div className="flex flex-col gap-2">
            <Label>Storage provider</Label>
            <div className="flex flex-col gap-2">
              {providers.map((p) => {
                const selected = p.id === activeId;
                const Icon = p.id === "local" ? HardDrive : p.id === "telegram-bot" ? Server : Cloud;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProvider(p.id)}
                    className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                      selected ? "border-primary bg-primary/5" : "border-border bg-card/30 hover:bg-accent"
                    }`}
                  >
                    <Icon
                      className={`size-5 shrink-0 mt-0.5 ${selected ? "text-primary" : "text-muted-foreground"}`}
                      aria-hidden="true"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{p.displayName}</span>
                        {selected && (
                          <Badge className="border-0 bg-primary/15 text-[10px] font-semibold text-primary">
                            Active
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">{p.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Config fields for the selected provider */}
          {provider && (provider.configFields.length > 0 || !provider.requiresConfig) && (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-card/30 p-3">
              {provider.configFields.length > 0 ? (
                <>
                  <div className="flex flex-col gap-3">
                    {provider.configFields.map((field) => (
                      <div key={field.key} className="flex flex-col gap-1.5">
                        <Label htmlFor={`storage-${field.key}`}>{field.label}</Label>
                        <Input
                          id={`storage-${field.key}`}
                          type={field.type === "password" ? "password" : field.type === "url" ? "url" : "text"}
                          value={values[field.key] ?? ""}
                          onChange={(e) =>
                            setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          placeholder={field.placeholder}
                        />
                        {field.help && (
                          <p className="text-[11px] text-muted-foreground">{field.help}</p>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {provider.id === "telegram-mtproto" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setLoginOpen(true)}
                        disabled={!values.apiId || !values.apiHash || testing}
                        className="gap-1.5"
                      >
                        <QrCode className="size-3.5" />
                        {values.session ? "Re-login" : "Log in to Telegram"}
                      </Button>
                    )}
                    {provider.id === "telegram-mtproto" && values.session && (
                      <Button variant="ghost" size="sm" onClick={handleLogout} className="text-muted-foreground">
                        Log out
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={handleTest} disabled={testing}>
                      {testing ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" /> Testing…
                        </>
                      ) : (
                        <>
                          <RefreshCw className="size-3.5" /> Test connection
                        </>
                      )}
                    </Button>
                    {testResult && (
                      <span
                        className={`flex items-center gap-1 text-xs ${
                          testResult.ok ? "text-green-600" : "text-destructive"
                        }`}
                      >
                        {testResult.ok ? (
                          <CheckCircle2 className="size-3.5" />
                        ) : (
                          <XCircle className="size-3.5" />
                        )}
                        {testResult.message}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No configuration needed. Uploads are stored locally in this browser.
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save storage settings</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <TelegramLogin
      open={loginOpen}
      apiId={values.apiId ?? ""}
      apiHash={values.apiHash ?? ""}
      onLoggedIn={handleLoggedIn}
      onOpenChange={setLoginOpen}
    />
    </>
  );
}
