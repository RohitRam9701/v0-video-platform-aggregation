"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldOff,
  Trash2,
  X,
} from "lucide-react";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useProviderStatus } from "@/hooks/use-feed";
import { getActiveMode } from "@/lib/adult-mode";
import {
  canManageApiKeys,
  deleteProfileApiKey,
  getProfileApiConfig,
  setProfileApiKey,
  setProfileProviderDisabled,
  type Profile,
} from "@/lib/profile-store";

interface ProfileApiKeysDialogProps {
  profile: Profile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange?: () => void;
  /** Restrict the dialog to a single provider (platform) by id. When omitted
   *  or null, it shows the full overview of every provider. */
  providerId?: string | null;
  /** When true, render as a full-height mainframe panel instead of a dialog. */
  inline?: boolean;
}

interface ApiKeyFieldProps {
  envVar: string;
  value: string;
  stored: boolean;
  revealed: boolean;
  onChange: (value: string) => void;
  onToggleReveal: () => void;
  onSave: () => void;
  onClear: () => void;
  onTest?: () => void;
  testState?: "idle" | "testing" | "ok" | "error";
  testMessage?: string;
}

function ApiKeyField({
  envVar,
  value,
  stored,
  revealed,
  onChange,
  onToggleReveal,
  onSave,
  onClear,
  onTest,
  testState,
  testMessage,
}: ApiKeyFieldProps) {
  return (
    <div className="flex items-center gap-2">
      <Label className="w-44 shrink-0 text-[11px] text-muted-foreground">{envVar}</Label>
      <Input
        type={revealed ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={stored ? "Stored (leave to keep)" : "Enter value"}
        className="h-9"
      />
      <Button
        variant="ghost"
        size="icon"
        className="size-9"
        onClick={onToggleReveal}
        aria-label={revealed ? "Hide value" : "Show value"}
      >
        {revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </Button>
      <Button variant="outline" size="sm" className="h-9" onClick={onSave} disabled={!value.trim()}>
        Save
      </Button>
      {onTest && (
        <Button
          variant="outline"
          size="sm"
          className="h-9"
          onClick={onTest}
          disabled={!value.trim() || testState === "testing"}
        >
          {testState === "testing" ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : testState === "ok" ? (
            <Check className="size-3.5" />
          ) : testState === "error" ? (
            <X className="size-3.5" />
          ) : (
            "Test"
          )}
        </Button>
      )}
      {stored && (
        <Button
          variant="ghost"
          size="icon"
          className="size-9 text-destructive hover:text-destructive"
          onClick={onClear}
          aria-label="Clear value"
        >
          <Trash2 className="size-4" />
        </Button>
      )}
      {testState === "ok" && testMessage && (
        <span className="text-xs text-emerald-600 dark:text-emerald-400">{testMessage}</span>
      )}
      {testState === "error" && testMessage && (
        <span className="text-xs text-destructive">{testMessage}</span>
      )}
    </div>
  );
}

export function ProfileApiKeysDialog({
  profile,
  open,
  onOpenChange,
  onChange,
  providerId = null,
  inline,
}: ProfileApiKeysDialogProps) {
  // API keys are mode-specific: normal mode shows the normal video-platform
  // providers (YouTube, Dailymotion, etc.); adult mode shows the adult-site
  // providers only — never the normal platforms.
  const mode = profile ? getActiveMode(profile.id) : "normal";
  const { data: statusData, isLoading } = useProviderStatus(mode);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [testStates, setTestStates] = useState<Record<string, "idle" | "testing" | "ok" | "error">>({});
  const [testMessages, setTestMessages] = useState<Record<string, string>>({});

  // Memoize the provider list so its reference is stable across renders.
  // Without this, the filter below creates a new array every render, which
  // would make the draft pre-fill effect (depending on `providers`) loop
  // forever — the client-side exception seen when opening the scoped popup.
  const allProviders = statusData?.providers;
  // When a specific provider is requested (a platform card's "API: Needs key"
  // chip), show only that provider's key fields; otherwise show every
  // provider as a full overview.
  const providers = useMemo(() => {
    const list = allProviders ?? [];
    return providerId ? list.filter((p) => p.id === providerId) : list;
  }, [allProviders, providerId]);
  const scopedProvider = useMemo(
    () =>
      providerId
        ? (allProviders ?? []).find((p) => p.id === providerId)
        : undefined,
    [allProviders, providerId],
  );
  const canManage = profile ? canManageApiKeys(profile) : false;

  // Reset drafts when the dialog opens for a different profile.
  useEffect(() => {
    if (open) {
      setRevealed({});
      setDrafts({});
      setTestStates({});
      setTestMessages({});
    }
  }, [open, profile?.id]);

  // Pre-fill drafts from stored keys when provider list is available.
  useEffect(() => {
    if (!profile || !canManage) return;
    const config = getProfileApiConfig(profile.id);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const provider of providers) {
        for (const envVar of [...provider.requiredEnv, ...(provider.optionalEnv ?? [])]) {
          if (!next[envVar]) next[envVar] = config.keys[envVar] ?? "";
        }
      }
      return next;
    });
  }, [profile, providers, canManage]);

  const handleSaveKey = (providerId: string, envVar: string) => {
    if (!profile) return;
    setProfileApiKey(profile.id, providerId, envVar, drafts[envVar] ?? "");
    onChange?.();
  };

  const handleClearKey = (envVar: string) => {
    if (!profile) return;
    deleteProfileApiKey(profile.id, envVar);
    setDrafts((prev) => ({ ...prev, [envVar]: "" }));
    setTestStates((prev) => ({ ...prev, [envVar]: "idle" }));
    setTestMessages((prev) => ({ ...prev, [envVar]: "" }));
    onChange?.();
  };

  const handleTest = async (providerId: string, envVar: string) => {
    const value = drafts[envVar] ?? "";
    if (!value.trim()) return;
    setTestStates((prev) => ({ ...prev, [envVar]: "testing" }));
    setTestMessages((prev) => ({ ...prev, [envVar]: "" }));
    try {
      const res = await fetch("/api/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId, keys: { [envVar]: value } }),
      });
      const result = (await res.json()) as { ok: boolean; message: string };
      setTestStates((prev) => ({ ...prev, [envVar]: result.ok ? "ok" : "error" }));
      setTestMessages((prev) => ({ ...prev, [envVar]: result.message }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Test failed.";
      setTestStates((prev) => ({ ...prev, [envVar]: "error" }));
      setTestMessages((prev) => ({ ...prev, [envVar]: message }));
    }
  };

  const handleToggleProvider = (providerId: string, enabled: boolean) => {
    if (!profile) return;
    // Deny-list: enabled = NOT disabled.
    setProfileProviderDisabled(profile.id, providerId, !enabled);
    onChange?.();
  };

  const content = (
        <>
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-lg leading-none font-semibold">
            <KeyRound className="size-5" />
            API Keys · {scopedProvider?.name ?? profile?.name ?? "Profile"}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            {scopedProvider
              ? `Add or manage the API key for ${scopedProvider.name}. Keys are stored per profile and apply only to that profile.`
              : `Each profile has its own set of video-provider API keys and controls which providers it can access. Changes apply only to this profile.`}
          </DialogDescription>
        </DialogHeader>

        {!profile ? (
          <p className="p-5 text-sm text-muted-foreground">No profile selected.</p>
        ) : !canManage ? (
          <div className="flex flex-col gap-3 p-5">
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <ShieldOff className="size-4 mt-0.5 shrink-0 text-amber-600" />
              <p className="text-sm text-amber-700">
                API keys and provider access are not available for child profiles. This keeps
                younger profiles restricted to providers that don't require configured keys.
              </p>
            </div>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        ) : mode === "adult" ? (
          // Adult Mode: the API Keys section shows adult-site platforms only.
          // Adult sites are loaded via their public web pages and none of them
          // require an API key, so there is nothing to configure here — the
          // normal video platforms (YouTube, Dailymotion, …) are never shown.
          <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <KeyRound className="size-5" />
            </div>
            <div>
              <p className="text-sm font-medium">No API-key platforms for adult mode</p>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Adult-mode platforms load through their public web pages and don't
                use API keys, so there's nothing to configure here. Normal video
                platforms like YouTube and Dailymotion are not available in adult
                mode.
              </p>
            </div>
          </div>
        ) : (
          <ScrollArea className="h-[55vh]">
            <div className="flex flex-col gap-2 p-4">
              {isLoading && <p className="text-sm text-muted-foreground">Loading providers…</p>}
              {!isLoading && providerId && providers.length === 0 && (
                <div className="flex flex-col items-center gap-2 p-8 text-center">
                  <p className="text-sm font-medium">No API-key configuration for this platform</p>
                  <p className="max-w-md text-sm text-muted-foreground">
                    This platform has no API key you can configure here. You can still
                    open it via its feed or its website.
                  </p>
                </div>
              )}
              {providers.map((provider) => {
                const config = getProfileApiConfig(profile.id);
                const enabled = !config.disabledProviders.includes(provider.id);
                const envVars = provider.requiredEnv;
                const optionalVars = provider.optionalEnv ?? [];
                const allSet = envVars.length > 0 && envVars.every((v) => config.keys[v]);
                return (
                  <div
                    key={provider.id}
                    className="flex flex-col gap-2 rounded-lg border border-border bg-card/40 p-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex flex-1 flex-col">
                        <span className="flex items-center gap-2 text-sm font-medium">
                          {provider.name}
                          {allSet && (
                            <Badge variant="secondary" className="text-[10px]">
                              <Check className="size-3" /> configured
                            </Badge>
                          )}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {envVars.length > 0
                            ? `Requires: ${envVars.join(", ")}`
                            : "No API key required"}
                        </span>
                      </span>
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) => handleToggleProvider(provider.id, e.target.checked)}
                          className="size-4 rounded"
                        />
                        Access
                      </label>
                    </div>

                    {envVars.length > 0 && (
                      <div className="flex flex-col gap-2">
                        {envVars.map((envVar) => (
                          <ApiKeyField
                            key={envVar}
                            envVar={envVar}
                            value={drafts[envVar] ?? ""}
                            stored={Boolean(config.keys[envVar])}
                            revealed={!!revealed[envVar]}
                            onChange={(v) => setDrafts((prev) => ({ ...prev, [envVar]: v }))}
                            onToggleReveal={() =>
                              setRevealed((prev) => ({ ...prev, [envVar]: !prev[envVar] }))
                            }
                            onSave={() => handleSaveKey(provider.id, envVar)}
                            onClear={() => handleClearKey(envVar)}
                            onTest={() => handleTest(provider.id, envVar)}
                            testState={testStates[envVar]}
                            testMessage={testMessages[envVar]}
                          />
                        ))}
                      </div>
                    )}

                    {optionalVars.length > 0 && (
                      <div className="flex flex-col gap-2 pt-1">
                        <span className="text-[10px] text-muted-foreground">
                          Optional (improves playback, not required for feeds)
                        </span>
                        {optionalVars.map((envVar) => (
                          <ApiKeyField
                            key={envVar}
                            envVar={envVar}
                            value={drafts[envVar] ?? ""}
                            stored={Boolean(config.keys[envVar])}
                            revealed={!!revealed[envVar]}
                            onChange={(v) => setDrafts((prev) => ({ ...prev, [envVar]: v }))}
                            onToggleReveal={() =>
                              setRevealed((prev) => ({ ...prev, [envVar]: !prev[envVar] }))
                            }
                            onSave={() => handleSaveKey(provider.id, envVar)}
                            onClear={() => handleClearKey(envVar)}
                            onTest={() => handleTest(provider.id, envVar)}
                            testState={testStates[envVar]}
                            testMessage={testMessages[envVar]}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}

        {canManage && (
          <div className="border-t border-border px-5 py-3">
            <p className="text-xs text-muted-foreground">
              Keys are stored per profile and sent to the feed/search endpoints only for that
              profile. Child profiles are blocked from managing keys.
            </p>
            <Button variant="outline" className="mt-2" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        )}
        </>
      );

  if (inline) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <div className="flex h-full flex-col overflow-hidden">{content}</div>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0">
        {content}
      </DialogContent>
    </Dialog>
  );
}
