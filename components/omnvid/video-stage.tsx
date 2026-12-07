"use client";

import { ExternalLink, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  currentHostname,
  directVideoMime,
  isDirectVideo,
} from "@/lib/media";

export interface PlayableVideo {
  id: string;
  title: string;
  creator?: string;
  /** Watch page on the provider, or a direct video file URL. */
  url: string;
  /** Iframe-ready player URL when the provider allows embedding. */
  embedUrl?: string;
  /** Twitch channel (resolved to a player on the client). */
  twitchChannel?: string;
  platformId?: string;
  platformName?: string;
  thumbnail?: string;
  /** Full metadata shown in the detail panel under the player. */
  description?: string;
  tags?: string[];
  durationSeconds?: number;
  views?: number;
  likes?: number;
  viewers?: number;
  publishedAt?: string;
  isLive?: boolean;
}

interface VideoStageProps {
  video: PlayableVideo;
}

/**
 * The OmniVid built-in player:
 *  - direct / uploaded video files play in a native <video> element;
 *  - provider videos that allow embedding play in an <iframe>;
 *  - providers that disallow embedding fall back to their own site/player.
 */
export function VideoStage({ video }: VideoStageProps) {
  // Build the embed source (Twitch needs the embedding hostname).
  let embedSrc: string | undefined;
  if (video.twitchChannel) {
    const params = new URLSearchParams({ channel: video.twitchChannel, parent: currentHostname() });
    embedSrc = `https://player.twitch.tv/?${params.toString()}`;
  } else {
    embedSrc = video.embedUrl;
  }
  const direct = !embedSrc && isDirectVideo(video.url);
  const mime = direct ? directVideoMime(video.url) : undefined;

  if (embedSrc) {
    return (
      <iframe
        key={video.id}
        src={embedSrc}
        title={video.title}
        className="size-full border-0"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }

  if (direct && mime) {
    return (
      <video
        key={video.id}
        src={video.url}
        controls
        autoPlay
        className="size-full"
        poster={video.thumbnail}
      />
    );
  }

  return (
    <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
      <Film className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="max-w-md text-sm text-muted-foreground">
        This platform does not allow the video to be played inside OmniVid&apos;s player, so it
        opens on the provider&apos;s site.
      </p>
      <Button onClick={() => window.open(video.url, "_blank", "noopener,noreferrer")}>
        <ExternalLink className="size-4" />
        Open on {video.platformName ?? "platform"}
      </Button>
    </div>
  );
}
