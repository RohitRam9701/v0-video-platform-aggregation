"use client";

import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import type { SourceStatus } from "@/lib/aggregator/types";
import { platformById } from "@/lib/platforms";
import { cn } from "@/lib/utils";

interface SourceChipsProps {
  sources: SourceStatus[];
  activeId: string | null;
  onSelect: (platformId: string | null) => void;
}

export function summarizeSources(sources: SourceStatus[]): string {
  const relevant = sources.filter((source) => source.state !== "unsupported");
  const live = relevant.filter((source) => source.state === "ok").length;
  const needKeys = relevant.filter((source) => source.state === "no-key").length;
  const failing = relevant.filter((source) => source.state === "error").length;
  const parts = [`${live} of ${relevant.length} sources live`];
  if (needKeys > 0) parts.push(`${needKeys} need API keys`);
  if (failing > 0) parts.push(`${failing} failing`);
  return parts.join(" · ");
}

export function describeSourceGaps(sources: SourceStatus[]): string | undefined {
  const missing = sources.filter((source) => source.state === "no-key");
  const failing = sources.filter(
    (source) => source.state === "error" && source.message,
  );
  if (missing.length === 0 && failing.length === 0) return undefined;
  const parts: string[] = [];
  if (missing.length > 0) {
    parts.push(`Add API keys to load ${missing.map((source) => source.name).join(", ")}.`);
  }
  if (failing.length > 0) {
    const details = failing.map(
      (source) => `${source.name}: ${source.message}`,
    );
    parts.push(`Failing — ${details.join("; ")}.`);
  }
  return parts.join(" ");
}

export function SourceChips({ sources, activeId, onSelect }: SourceChipsProps) {
  const relevant = sources.filter((source) => source.state !== "unsupported");
  if (relevant.length === 0) return null;

  return (
    <ScrollArea className="w-full">
      <div className="flex items-center gap-1.5 pb-2">
        <Button
          type="button"
          size="sm"
          variant={activeId === null ? "secondary" : "ghost"}
          className="h-7 shrink-0 text-xs"
          aria-pressed={activeId === null}
          onClick={() => onSelect(null)}
        >
          All sources
        </Button>
        {relevant.map((source) => {
          const isActive = activeId === source.platformId;
          const needsKey = source.state === "no-key";
          const label = needsKey ? "needs key" : source.state === "error" ? "error" : String(source.count);
          return (
            <Button
              key={source.platformId}
              type="button"
              size="sm"
              variant={isActive ? "secondary" : "ghost"}
              className="h-7 shrink-0 gap-1.5 text-xs"
              aria-pressed={isActive}
              disabled={needsKey}
              title={source.message}
              onClick={() => onSelect(isActive ? null : source.platformId)}
            >
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: platformById(source.platformId)?.color }}
                aria-hidden="true"
              />
              {source.name}
              <span className={cn("tabular-nums", source.state === "error" ? "text-destructive" : "text-muted-foreground")}>
                {label}
              </span>
            </Button>
          );
        })}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
