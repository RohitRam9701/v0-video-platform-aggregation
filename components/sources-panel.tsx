"use client";

import { ExternalLink } from "lucide-react";
import { SourceStatusList } from "@/components/source-status-list";
import { platforms, readableColor } from "@/lib/platforms";

export function SourcesPanel() {
  const linkOnly = platforms.filter((platform) => platform.access === "link");

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 p-4 lg:p-6">
      <header className="space-y-1">
        <h2 className="text-lg font-semibold text-foreground">Data sources</h2>
        <p className="text-sm text-muted-foreground">
          Feeds come from each platform&apos;s public API. Regional feeds follow the country selected in the header.
          Platforms that do not offer a public API open on their own site.
        </p>
      </header>

      <section aria-labelledby="api-sources-heading" className="space-y-3">
        <h3 id="api-sources-heading" className="text-sm font-semibold text-foreground">
          API-connected platforms
        </h3>
        <SourceStatusList />
      </section>

      <section aria-labelledby="link-sources-heading" className="space-y-3">
        <div className="space-y-1">
          <h3 id="link-sources-heading" className="text-sm font-semibold text-foreground">
            Link-only platforms
          </h3>
          <p className="text-xs text-muted-foreground">
            These platforms do not offer a discovery or search API to third-party apps, so OmniVid links to them directly.
          </p>
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {linkOnly.map((platform) => (
            <li key={platform.id}>
              <a
                href={platform.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 text-sm transition-colors hover:border-primary/40"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="flex size-7 shrink-0 items-center justify-center rounded-md text-[10px] font-bold"
                    style={{ backgroundColor: `${platform.color}26`, color: readableColor(platform.color) }}
                    aria-hidden="true"
                  >
                    {platform.icon}
                  </span>
                  <span className="truncate text-foreground">{platform.name}</span>
                </span>
                <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
