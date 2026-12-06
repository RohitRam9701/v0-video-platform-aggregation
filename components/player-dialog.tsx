"use client";

import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { MediaItem } from "@/lib/aggregator/types";
import { currentHostname, formatCount, resolveEmbedSrc } from "@/lib/media";
import { platformById } from "@/lib/platforms";

interface PlayerDialogProps {
  item: MediaItem | null;
  onOpenChange: (open: boolean) => void;
}

export function PlayerDialog({ item, onOpenChange }: PlayerDialogProps) {
  const platform = item ? platformById(item.platformId) : undefined;
  const embedSrc = item ? resolveEmbedSrc(item, currentHostname()) : undefined;
  const audience = item?.isLive ? item.viewers : item?.views;

  return (
    <Dialog open={item !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl gap-0 overflow-hidden p-0">
        {item && (
          <>
            <DialogHeader className="border-b border-border px-5 py-4">
              <DialogTitle className="line-clamp-2 text-base">{item.title}</DialogTitle>
              <DialogDescription>
                {item.creator}
                {platform ? ` · ${platform.name}` : ""}
              </DialogDescription>
            </DialogHeader>
            <div className="aspect-video w-full bg-muted">
              {embedSrc ? (
                <iframe
                  key={item.id}
                  src={embedSrc}
                  title={item.title}
                  className="size-full border-0"
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <div className="flex size-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
                  This platform does not allow embedded playback.
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="text-xs text-muted-foreground">
                {audience !== undefined ? `${formatCount(audience)} ${item.isLive ? "watching" : "views"}` : ""}
              </span>
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href={item.url} target="_blank" rel="noopener noreferrer">
                  Open on {platform?.name ?? "platform"}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
