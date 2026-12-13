"use client";

/**
 * Mainframe web view — loads a URL inside the mainframe as a regular web page.
 * This is the in-app browser used both by the Platforms tab's "Open in
 * Mainframe" option and by videos that can't be embedded in an <iframe>
 * (e.g. Dailymotion without a Player ID, which returns 403 on embed). Loading
 * the watch page here lets the video actually play inside OmniVid.
 *
 * One component, two runtimes (the app detects which it is running in):
 *   - Desktop (Electron): the site loads in the embedded Chromium
 *     (WebContentsView) — a real browser context with local audio/video and
 *     natural input. Back/Forward/Reload controls drive the embedded browser.
 *   - Web (browser): the site loads through the hidden-browser embed endpoint
 *     (/api/embed), which renders it server-side and serves it from our origin,
 *     so X-Frame-Options / frame-ancestors no longer blocks it. Falls back to a
 *     direct load if the hidden browser is unavailable.
 *
 * The "Open in new tab" link always opens the real site in the user's browser.
 */

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { readableColor } from "@/lib/platforms";
import { useDesktopBrowser } from "@/hooks/use-desktop-browser";
import { useOmnvid } from "@/hooks/use-omnvid-state";

interface UrlWebViewProps {
  /** The URL to load in the in-app browser. */
  url: string;
  /** Title shown in the header (platform name or video title). */
  title: string;
  /** Optional accent color for the header identity chip. */
  color?: string;
  /** Optional short label/icon for the header identity chip. */
  icon?: string;
  /** Called when the user exits the web view (back button / close). */
  onBack: () => void;
}

export function UrlWebView({ url, title, color, icon, onBack }: UrlWebViewProps) {
  const desktop = useDesktopBrowser();
  const { activeProfile } = useOmnvid();
  const [reloadKey, setReloadKey] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Web mode: route the iframe through the hidden-browser embed endpoint.
  const embedSrc = `/api/embed?url=${encodeURIComponent(url)}`;

  // Desktop mode: open the site in the embedded browser (custom browser).
  useEffect(() => {
    if (!desktop.isDesktop) return;
    desktop.open(url, activeProfile.id);

    return () => {
      desktop.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desktop.isDesktop, url, activeProfile.id]);

  // Desktop mode: keep the embedded browser aligned with the mainframe area.
  useEffect(() => {
    if (!desktop.isDesktop || !containerRef.current) return;

    const sendBounds = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        desktop.setBounds({
          x: rect.left,
          y: rect.top,
          width: rect.width,
          height: rect.height,
        });
      }
    };
    sendBounds();
    const observer = new ResizeObserver(sendBounds);
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desktop.isDesktop]);

  const handleReload = () => {
    if (desktop.isDesktop) {
      desktop.reload();
    } else {
      setReloadKey((k) => k + 1);
    }
  };

  const handleExit = () => {
    if (desktop.isDesktop) {
      desktop.close();
    }
    onBack();
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header — back to the previous view, identity, and controls. */}
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={handleExit}
          aria-label="Back"
        >
          <ArrowLeft className="size-4" />
        </Button>
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
          style={{
            backgroundColor: color ? `${color}26` : undefined,
            color: color ? readableColor(color) : undefined,
          }}
          aria-hidden="true"
        >
          {icon ?? "🌐"}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {desktop.isDesktop ? "Open in embedded browser" : "Loaded as a website in the mainframe"}
          </p>
        </div>

        {/* Browser navigation controls (desktop embedded browser). */}
        {desktop.isDesktop && (
          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={desktop.back}
              disabled={!desktop.navState.canGoBack}
              aria-label="Browser back"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={desktop.forward}
              disabled={!desktop.navState.canGoForward}
              aria-label="Browser forward"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="gap-1"
          onClick={handleReload}
          aria-label="Reload page"
        >
          <RefreshCw className="size-4" />
          Refresh
        </Button>
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <a href={url} target="_blank" rel="noopener noreferrer">
            Open in new tab
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </Button>
      </div>

      {/* The website surface.
          - Desktop: an empty container that the embedded WebContentsView covers.
          - Web: an iframe loaded via the hidden-browser embed route. */}
      <div ref={containerRef} className="relative min-h-0 flex-1 bg-background">
        {!desktop.isDesktop && (
          <iframe
            key={reloadKey}
            src={embedSrc}
            title={`${title} — opened in mainframe`}
            className="size-full"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            referrerPolicy="no-referrer"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            loading="eager"
          />
        )}
        {desktop.isDesktop && (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {desktop.navState.loading ? "Loading in embedded browser…" : "Loading in embedded browser"}
          </div>
        )}
      </div>

      {/* Helpful note. */}
      <div className="flex items-start gap-2 border-t border-border bg-muted/30 px-4 py-2">
        <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <p className="text-[11px] leading-snug text-muted-foreground">
          {desktop.isDesktop
            ? "The site opens in OmniVid's embedded browser with local audio and video. If it appears blank, the site may refuse to render — use Open in new tab to visit it directly."
            : "The site is loaded in a hidden browser inside the app. If this page appears blank, the site may refuse to render — use Open in new tab to visit it directly instead."}
        </p>
      </div>
    </div>
  );
}
