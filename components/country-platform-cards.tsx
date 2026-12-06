"use client";

import { ExternalLink, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlatformMark, openScopePlatform } from "@/components/platform-mark";
import { ACCESS_LABEL, platformsForScope } from "@/lib/country-platforms";
import type { Platform } from "@/lib/platforms";

interface CountryPlatformCardsProps {
  countryCode: string;
  countryName: string;
  onBrowsePlatform: (platform: Platform) => void;
}

export function CountryPlatformCards({ countryCode, countryName, onBrowsePlatform }: CountryPlatformCardsProps) {
  const entries = platformsForScope(countryCode);

  if (entries.length === 0) {
    return (
      <p className="text-sm leading-relaxed text-muted-foreground">
        No platforms are listed for {countryName} yet. The feed below still includes any API that filters by country.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {entries.map((entry) => {
        const browsable = entry.access === "api";
        return (
          <li key={entry.name} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
            <PlatformMark entry={entry} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{entry.name}</p>
              <p className="text-xs text-muted-foreground">{ACCESS_LABEL[entry.access]}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              aria-label={`${browsable ? "Browse" : "Open"} ${entry.name}`}
              onClick={() => openScopePlatform(entry, onBrowsePlatform)}
            >
              {browsable ? <Monitor className="size-3.5" aria-hidden="true" /> : <ExternalLink className="size-3.5" aria-hidden="true" />}
              {browsable ? "Browse" : "Open"}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
