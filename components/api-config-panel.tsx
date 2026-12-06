"use client";

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useProviderInfo } from "@/hooks/use-videos";
import { API_PLATFORM_IDS, platforms } from "@/lib/platforms";
import { CheckCircle2, ExternalLink, KeyRound, Shield, Zap } from "lucide-react";

interface ApiConfigPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ApiConfigPanel({ open, onOpenChange }: ApiConfigPanelProps) {
  const providers = useProviderInfo();
  const connected = providers.filter((p) => p.enabled).length;
  const noApi = platforms.filter((p) => !API_PLATFORM_IDS.has(p.id)).length;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 bg-card p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle className="flex items-center gap-2 text-foreground">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10">
              <KeyRound className="size-4 text-primary" />
            </div>
            API Configuration
          </SheetTitle>
          <SheetDescription>
            {providers.length > 0 ? `${connected} of ${providers.length} API sources active. ` : ""}
            Keys live on the server as environment variables, never in the browser.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1">
          <div className="space-y-3 p-4">
            <div className="flex gap-2 rounded-lg border border-border bg-background/50 p-3 text-xs text-muted-foreground">
              <Shield className="mt-0.5 size-4 shrink-0 text-primary" />
              <p>
                Add each variable in Vercel: <span className="font-medium text-foreground">Project → Settings → Environment
                Variables</span>, then redeploy. For local development, put them in a <code>.env.local</code> file.
              </p>
            </div>

            {providers.length === 0 && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}

            {providers.map((p) => (
              <div key={p.id} className="rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-foreground">{p.name}</h4>
                  {p.enabled ? (
                    <Badge variant="outline" className="gap-1 text-[10px] text-emerald-500 border-emerald-500/30">
                      <CheckCircle2 className="size-3" />
                      {p.env.length === 0 ? "Active (no key needed)" : "Connected"}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] text-amber-500 border-amber-500/30">
                      Needs key
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Provides: {p.kinds.join(", ")}
                  {p.canSearch ? ", search" : ""}
                  {p.regional ? "" : " · global catalogue (not region-specific)"}
                  {p.feedRegions ? ` · feed for ${p.feedRegions.join(", ")} only` : ""}
                </p>
                {p.env.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.env.map((name) => (
                      <code
                        key={name}
                        className={`rounded border px-1.5 py-0.5 text-[11px] ${
                          p.missingEnv.includes(name) ? "border-amber-500/40 text-amber-500" : "border-border text-muted-foreground"
                        }`}
                      >
                        {name}
                        {p.missingEnv.includes(name) ? " (missing)" : " ✓"}
                      </code>
                    ))}
                  </div>
                )}
                <a
                  href={p.docs}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <ExternalLink className="size-3" />
                  How to get access
                </a>
              </div>
            ))}

            <div className="flex gap-2 rounded-lg border border-border bg-background/50 p-3 text-xs text-muted-foreground">
              <Zap className="mt-0.5 size-4 shrink-0" />
              <p>
                {noApi} other platforms in the catalogue (TikTok, Instagram, Facebook, X, Hotstar and more) don&apos;t offer
                a public API for fetching their videos. OmniVid links to their own search instead.
              </p>
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
