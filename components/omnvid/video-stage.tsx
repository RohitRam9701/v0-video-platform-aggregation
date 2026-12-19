"use client";

import { useEffect, useState } from "react";
import { Globe, Film, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  currentHostname,
  deriveEmbedUrl,
  directVideoMime,
  isDirectVideo,
} from "@/lib/media";
import { getNativeVideoUrl } from "@/lib/native-videos";
import { useOmnvid } from "@/hooks/use-omnvid-state";

export interface PlayableVideo {
  id: string;
  title: string;
  creator?: string;
  /** Watch page on the provider, a direct video file URL, or `native:<id>`. */
  url: string;
  /** Iframe-ready player URL when the provider allows embedding. */
  embedUrl?: string;
  directMime?: string;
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
 *
 * Uploaded (native) videos use a `native:<id>` URL marker; the real playable
 * URL is resolved through the profile's storage provider via getNativeVideoUrl.
 */
export function VideoStage({ video }: VideoStageProps) {
  const { openInMainframe } = useOmnvid();
  // Resolve native video URLs asynchronously.
  const isNative = video.url.startsWith("native:");
  const nativeId = isNative ? video.url.slice("native:".length) : null;
  const [nativeUrl, setNativeUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isNative || !nativeId) {
      setNativeUrl(null);
      return;
    }
    let cancelled = false;
    setNativeUrl(null);
    getNativeVideoUrl(nativeId)
      .then((url) => {
        if (!cancelled) setNativeUrl(url);
      })
      .catch(() => {
        if (!cancelled) setNativeUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isNative, nativeId]);

  // Build the embed source (Twitch needs the embedding hostname).
  // Always derive an embed URL from the watch URL when embedUrl is not stored,
  // so saved/liked/history/playlist videos play in the embedded player.
  let embedSrc: string | undefined;
  if (video.twitchChannel) {
    const params = new URLSearchParams({ channel: video.twitchChannel, parent: currentHostname() });
    embedSrc = `https://player.twitch.tv/?${params.toString()}`;
  } else {
    embedSrc = video.embedUrl ?? deriveEmbedUrl(video as Parameters<typeof deriveEmbedUrl>[0]);
  }

  // A native video resolves to a direct blob/object URL.
  const directUrl = isNative ? nativeUrl : video.url;
  const direct = !embedSrc && (isNative ? Boolean(nativeUrl) : Boolean(video.directMime) || isDirectVideo(video.url));
  const mime = direct ? (isNative ? "video/mp4" : video.directMime ?? directVideoMime(video.url)) : undefined;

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

  if (direct && directUrl && mime) {
    return (
      <video
        key={video.id}
        src={directUrl}
        controls
        autoPlay
        className="size-full"
        poster={video.thumbnail}
      />
    );
  }

  if (isNative && !nativeUrl) {
    return (
      <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
        <Loader2 className="size-8 animate-spin text-muted-foreground" aria-hidden="true" />
        <p className="max-w-md text-sm text-muted-foreground">
          Loading your video from storage…
        </p>
      </div>
    );
  }

  return (
    <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
      <Film className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="max-w-md text-sm text-muted-foreground">
        This platform does not allow the video to be embedded in OmniVid&apos;s player, so it
        opens in the app&apos;s browser to play.
      </p>
      <Button onClick={() => openInMainframe(video.url, video.title)}>
        <Globe className="size-4" />
        Open in app browser
      </Button>
    </div>
  );
}
