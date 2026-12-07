"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { MediaItem } from "@/lib/aggregator/types";
import { formatCount, resolvePlatformBadge } from "@/lib/media";
import { VideoStage } from "@/components/omnvid/video-stage";
import { VideoDetails } from "@/components/omnvid/video-details";

interface PlayerDialogProps {
  item: MediaItem | null;
  onOpenChange: (open: boolean) => void;
}

export function PlayerDialog({ item, onOpenChange }: PlayerDialogProps) {
  const platform = item ? resolvePlatformBadge(item.platformId) : undefined;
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
        description: item.description,
        tags: item.tags,
        durationSeconds: item.durationSeconds,
        views: item.views,
        likes: item.likes,
        viewers: item.viewers,
        publishedAt: item.publishedAt,
        isLive: item.isLive,
      }
    : null;

  return (
    <Dialog open={item !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl gap-0 overflow-hidden p-0">
        {item && playable && (
          <>
            <DialogHeader className="border-b border-border px-5 py-4">
              <div className="flex items-center gap-2">
                {platform && (
                  <Badge
                    className="border-0 gap-1.5 font-semibold"
                    style={{
                      backgroundColor: `${platform.color}22`,
                      color: platform.color,
                    }}
                  >
                    <span
                      className="size-1.5 rounded-full"
                      style={{ backgroundColor: platform.color }}
                      aria-hidden="true"
                    />
                    {platform.name}
                  </Badge>
                )}
              </div>
              <DialogTitle className="line-clamp-2 text-base">{item.title}</DialogTitle>
              <DialogDescription>{item.creator}</DialogDescription>
            </DialogHeader>
            <div className="flex w-full items-center justify-center bg-muted">
              <div className="relative aspect-video h-[48vh] max-w-full overflow-hidden">
                <VideoStage video={playable} />
              </div>
            </div>
            <div className="flex flex-col gap-3 px-5 py-3">
              <div className="flex items-center justify-between gap-3">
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
              <VideoDetails video={playable} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
