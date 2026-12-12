"use client";

/**
 * Platform web view — loads a platform's own website inside the mainframe as a
 * regular embedded web page (an iframe). This is the "Open in mainframe"
 * option from the Platforms tab: a user who can't get an API key can still
 * browse that platform's site from within OmniVid without leaving the app.
 *
 * Note on embedding: not every website allows being loaded inside an iframe.
 * Some sites send `X-Frame-Options: DENY|SAMEORIGIN` or a restrictive CSP
 * `frame-ancestors` header, which browsers enforce and which blocks the embed
 * (YouTube does this). For those, the header's "Open in new tab" link is the
 * fallback — it always works.
 */

import { useState } from "react";
import { ArrowLeft, ExternalLink, RefreshCw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { readableColor } from "@/lib/platforms";
import type { Platform } from "@/lib/platforms";

export function PlatformWebView({
  platform,
  onBack,
}: {
  platform: Platform;
  onBack: () => void;
}) {
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <div className="flex h-full flex-col">
      {/* Header — back to the directory, platform identity, and controls. */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onBack}
          aria-label="Back to all platforms"
        >
          <ArrowLeft className="size-4" />
        </Button>
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
          style={{ backgroundColor: `${platform.color}26`, color: readableColor(platform.color) }}
          aria-hidden="true"
        >
          {platform.icon}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-foreground">{platform.name}</h2>
          <p className="truncate text-xs text-muted-foreground">
            Loaded as a website in the mainframe
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setReloadKey((k) => k + 1)}
          aria-label="Reload page"
        >
          <RefreshCw className="size-4" />
        </Button>
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <a href={platform.url} target="_blank" rel="noopener noreferrer">
            Open in new tab
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </Button>
      </div>

      {/* The embedded website. */}
      <div className="relative min-h-0 flex-1 bg-background">
        <iframe
          key={reloadKey}
          src={platform.url}
          title={`${platform.name} — opened in mainframe`}
          className="size-full"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="no-referrer"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          loading="eager"
        />
      </div>

      {/* Helpful note — some sites block iframe embedding via security headers. */}
      <div className="flex items-start gap-2 border-t border-border bg-muted/30 px-4 py-2">
        <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <p className="text-[11px] leading-snug text-muted-foreground">
          If this page appears blank, the site blocks being loaded inside another
          page (a common security setting). Use <strong>Open in new tab</strong> to
          visit it directly instead.
        </p>
      </div>
    </div>
  );
}
