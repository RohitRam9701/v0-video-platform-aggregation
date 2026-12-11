"use client";

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useProviderStatus } from "@/hooks/use-feed";
import { useOmnvid } from "@/hooks/use-omnvid-state";
import { getProfileApiConfig } from "@/lib/profile-store";
import { cn } from "@/lib/utils";

function keyLabel(requiredEnv: string[], allSet: boolean): string {
  if (requiredEnv.length === 0) return "No key needed";
  return allSet ? "Key set" : "Needs key";
}

export function SourceStatusList() {
  const { data, error, isLoading } = useProviderStatus();
  const { activeProfile } = useOmnvid();

  // Reflect the active profile's own API keys + provider access.
  const profileConfig = useMemo(() => {
    try {
      return getProfileApiConfig(activeProfile.id);
    } catch {
      return { keys: {}, disabledProviders: [] as string[] };
    }
  }, [activeProfile.id]);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-20 w-full" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return <p role="alert" className="text-sm text-destructive">Could not load source status.</p>;
  }

  return (
    <ul className="space-y-2">
      {data.providers.map((provider) => {
        const allSet =
          provider.requiredEnv.length === 0 ||
          provider.requiredEnv.every((v) => Boolean(profileConfig.keys[v]));
        const enabled = !profileConfig.disabledProviders.includes(provider.id);
        const ready = provider.requiredEnv.length === 0 || allSet;
        return (
          <li key={provider.id} className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground">{provider.name}</span>
              <div className="flex items-center gap-1.5">
                {!enabled && provider.requiredEnv.length > 0 && (
                  <Badge variant="outline" className="text-[10px] border-muted-foreground/40 text-muted-foreground">
                    Off
                  </Badge>
                )}
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[10px]",
                    ready ? "border-emerald-500/40 text-emerald-600 dark:text-emerald-400" : "border-amber-500/40 text-amber-600 dark:text-amber-400",
                  )}
                >
                  {keyLabel(provider.requiredEnv, allSet)}
                </Badge>
              </div>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Feeds: {provider.feeds.length > 0 ? provider.feeds.join(", ") : "none"}
              {provider.search ? " · search" : ""}
            </p>
            <p className="text-xs text-muted-foreground">
              Countries: {provider.countries === "all" ? "all supported" : provider.countries.join(", ")}
            </p>
            {provider.requiredEnv.length > 0 && (
              <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                {provider.requiredEnv.join(", ")}
                {!allSet && " · some missing for this profile"}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
