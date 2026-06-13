"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { ExternalLink, AlertCircle } from "lucide-react";

interface ExternalLinkPlayerProps {
  videoId: string;
  platformUrl?: string;
  platformName?: string;
  title?: string;
}

export function ExternalLinkPlayer({
  videoId,
  platformUrl,
  platformName,
  title,
}: ExternalLinkPlayerProps) {
  const videoUrl = platformUrl ? `${platformUrl.replace(/\/$/, '')}/${videoId}` : videoId;

  return (
    <div className="w-full aspect-video bg-gradient-to-br from-card to-background rounded-lg overflow-hidden flex flex-col items-center justify-center gap-4 border border-border p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <AlertCircle className="size-12 text-muted-foreground" />
        <div>
          <h3 className="font-semibold text-foreground mb-1">
            {platformName} Video
          </h3>
          <p className="text-sm text-muted-foreground mb-4">
            This video is not available for inline playback. Click below to watch on {platformName}.
          </p>
          {title && (
            <p className="text-xs text-muted-foreground italic line-clamp-2">
              &quot;{title}&quot;
            </p>
          )}
        </div>
      </div>

      <Button
        asChild
        className="gap-2"
      >
        <a
          href={videoUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink className="size-4" />
          Watch on {platformName}
        </a>
      </Button>
    </div>
  );
}
