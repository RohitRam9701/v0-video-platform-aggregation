"use client";

import React, { useState } from "react";
import { PlayerType } from "@/lib/platforms";
import { YouTubePlayer } from "./youtube";
import { VimeoPlayer } from "./vimeo";
import { DailymotionPlayer } from "./dailymotion";
import { TwitchPlayer } from "./twitch";
import { ExternalLinkPlayer } from "./external-link";
import { Button } from "@/components/ui/button";
import { ExternalLink, AlertCircle } from "lucide-react";

interface VideoPlayerProps {
  videoId: string;
  platformId: string;
  playerType: PlayerType;
  title?: string;
  platformName?: string;
  platformUrl?: string;
  onError?: (error: string) => void;
}

export function VideoPlayer({
  videoId,
  platformId,
  playerType,
  title,
  platformName,
  platformUrl,
  onError,
}: VideoPlayerProps) {
  const [error, setError] = useState<string | null>(null);

  const handleError = (err: string) => {
    console.log("[v0] Video player error:", err);
    setError(err);
    onError?.(err);
  };

  if (error) {
    return (
      <ExternalLinkPlayer
        videoId={videoId}
        platformUrl={platformUrl}
        platformName={platformName}
        title={title}
      />
    );
  }

  switch (playerType) {
    case "youtube-iframe":
      return (
        <YouTubePlayer
          videoId={videoId}
          title={title}
          onError={handleError}
        />
      );

    case "vimeo-iframe":
      return (
        <VimeoPlayer
          videoId={videoId}
          title={title}
          onError={handleError}
        />
      );

    case "dailymotion-iframe":
      return (
        <DailymotionPlayer
          videoId={videoId}
          title={title}
          onError={handleError}
        />
      );

    case "custom-embed":
      if (platformId === "twitch") {
        return (
          <TwitchPlayer
            videoId={videoId}
            title={title}
            onError={handleError}
          />
        );
      }
      return (
        <ExternalLinkPlayer
          videoId={videoId}
          platformUrl={platformUrl}
          platformName={platformName}
          title={title}
        />
      );

    case "external-link":
    case "none":
    default:
      return (
        <ExternalLinkPlayer
          videoId={videoId}
          platformUrl={platformUrl}
          platformName={platformName}
          title={title}
        />
      );
  }
}

export { YouTubePlayer } from "./youtube";
export { VimeoPlayer } from "./vimeo";
export { DailymotionPlayer } from "./dailymotion";
export { TwitchPlayer } from "./twitch";
export { ExternalLinkPlayer } from "./external-link";
