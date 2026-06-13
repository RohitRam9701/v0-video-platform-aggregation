"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { VideoPlayer } from "./video-players";
import { Platform, PlayerType } from "@/lib/platforms";
import { X, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

interface VideoPlayerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  videoId: string;
  title: string;
  platform: Platform;
  thumbnail?: string;
}

export function VideoPlayerModal({
  open,
  onOpenChange,
  videoId,
  title,
  platform,
  thumbnail,
}: VideoPlayerModalProps) {
  const playerType = platform.playerType || "external-link";
  const [playerError, setPlayerError] = useState<string | null>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl p-0 gap-0 overflow-hidden max-h-[90vh]">
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div className="relative bg-black flex flex-col max-h-[90vh]">
          {/* Close button */}
          <button
            onClick={() => onOpenChange(false)}
            className="absolute top-4 right-4 z-50 rounded-full bg-background/80 p-2 hover:bg-background transition-colors"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>

          {/* Video player */}
          <div className="flex-1 flex items-center justify-center overflow-hidden p-4">
            <VideoPlayer
              videoId={videoId}
              platformId={platform.id}
              playerType={playerType as PlayerType}
              title={title}
              platformName={platform.name}
              platformUrl={platform.url}
              onError={setPlayerError}
            />
          </div>

          {/* Video info footer */}
          <div className="border-t border-border bg-card/50 p-4 space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground line-clamp-2 mb-2">
                {title}
              </h2>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: platform.color }}
                  />
                  <span className="text-sm font-medium text-muted-foreground">
                    {platform.name}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                  className="gap-2 text-xs"
                >
                  <a
                    href={`${platform.url}/${videoId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="size-3.5" />
                    Open on {platform.name}
                  </a>
                </Button>
              </div>
            </div>

            {playerError && (
              <div className="text-xs text-destructive bg-destructive/10 p-2 rounded">
                {playerError}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
