"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ExternalLink } from "lucide-react";
import { platformById } from "@/lib/platforms";
import type { Video } from "@/lib/providers/types";

interface Props {
  video: Video | null;
  onClose: () => void;
}

export function VideoPlayerModal({ video, onClose }: Props) {
  const platform = video ? platformById.get(video.platformId) : undefined;
  const embedSrc =
    video?.embedUrl && typeof window !== "undefined"
      ? video.embedUrl.replace("{host}", window.location.hostname)
      : undefined;

  return (
    <Dialog open={!!video} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl gap-0 overflow-hidden p-0">
        <DialogHeader className="px-4 pt-4 pb-3 pr-12">
          <DialogTitle className="line-clamp-2 text-base">{video?.title}</DialogTitle>
          <DialogDescription className="text-xs">
            {video?.channel}
            {platform ? ` · ${platform.name}` : ""}
          </DialogDescription>
        </DialogHeader>

        {video && (
          <div className="flex justify-center bg-black">
            {embedSrc ? (
              <div className={video.vertical ? "aspect-[9/16] max-h-[70vh]" : "aspect-video w-full"}>
                <iframe
                  key={embedSrc}
                  src={embedSrc}
                  title={video.title}
                  className="size-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
                />
              </div>
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 p-6 text-center">
                <p className="text-sm text-muted-foreground">
                  {platform?.name ?? "This platform"} doesn&apos;t allow playing this video inside OmniVid.
                </p>
                {video.videoUrl && (
                  <Button asChild>
                    <a href={video.videoUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="mr-2 size-4" />
                      Watch on {platform?.name ?? "the original site"}
                    </a>
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-4 py-3 text-xs text-muted-foreground">
          <span>
            {video?.views} {video?.isLive ? "watching" : "views"}
            {video?.timeAgo ? ` · ${video.timeAgo}` : ""}
          </span>
          {video?.videoUrl && (
            <Button variant="ghost" size="sm" asChild className="gap-1.5 text-xs">
              <a href={video.videoUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-3.5" />
                Open on {platform?.name ?? "original site"}
              </a>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
