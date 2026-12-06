"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { MediaItem } from "@/lib/aggregator/types";
import { formatCount } from "@/lib/media";
import { platformById } from "@/lib/platforms";
import { VideoStage } from "@/components/omnvid/video-stage";

interface PlayerDialogProps {
  item: MediaItem | null;
  onOpenChange: (open: boolean) => void;
}

export function PlayerDialog({ item, onOpenChange }: PlayerDialogProps) {
  const platform = item ? platformById(item.platformId) : undefined;
  const audience = item?.isLive ? item.viewers : item?.views;

  const playable = item
    ? {
        id: item.id,
        title: item.title,
        creator: item.creator,
        url: item.url,
        embedUrl: item.embedUrl,
        twitchChannel: item.twitchChannel,
        platformId: item.platformId,
        platformName: platform?.name,
        thumbnail: item.thumbnail,
      }
    : null;

  return (
    <Dialog open={item !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl gap-0 overflow-hidden p-0">
        {item && playable && (
          <>
            <DialogHeader className="border-b border-border px-5 py-4">
              <DialogTitle className="line-clamp-2 text-base">{item.title}</DialogTitle>
              <DialogDescription>
                {item.creator}
                {platform ? ` · ${platform.name}` : ""}
              </DialogDescription>
            </DialogHeader>
            <div className="flex w-full items-center justify-center bg-muted">
              <div className="relative aspect-video h-[48vh] max-w-full overflow-hidden">
                <VideoStage video={playable} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="text-xs text-muted-foreground">
                {audience !== undefined ? `${formatCount(audience)} ${item.isLive ? "watching" : "views"}` : ""}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => window.open(item.url, "_blank", "noopener,noreferrer")}
              >
                Open on {platform?.name ?? "platform"}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
