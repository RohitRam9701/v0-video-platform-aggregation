"use client";

import React, { useEffect, useRef } from "react";

interface TwitchPlayerProps {
  videoId: string;
  title?: string;
  isLive?: boolean;
  onError?: (error: string) => void;
}

export function TwitchPlayer({
  videoId,
  title,
  isLive = false,
  onError,
}: TwitchPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Load Twitch Embed API if not already loaded
    if (!window.Twitch) {
      const script = document.createElement("script");
      script.src = "https://embed.twitch.tv/embed.js";
      script.async = true;
      document.body.appendChild(script);
    } else if (window.Twitch.Embed) {
      // If API is loaded, refresh embeds
      window.Twitch.Embed.lib.media.embed(containerRef.current);
    }
  }, [videoId]);

  if (isLive) {
    // Live channel embed
    return (
      <div
        ref={containerRef}
        className="w-full bg-black rounded-lg overflow-hidden"
        style={{ aspectRatio: "16/9" }}
      >
        <iframe
          src={`https://twitch.tv/embed/${videoId}/chat?parent=${typeof window !== 'undefined' ? window.location.hostname : 'localhost'}`}
          frameBorder="0"
          allowFullScreen
          scrolling="no"
          className="w-full h-full"
          title={title || "Twitch Live"}
          onError={() => onError?.("Failed to load Twitch stream")}
        />
      </div>
    );
  }

  // VOD embed
  return (
    <div
      ref={containerRef}
      className="w-full aspect-video bg-black rounded-lg overflow-hidden"
    >
      <iframe
        src={`https://twitch.tv/embed/${videoId}?parent=${typeof window !== 'undefined' ? window.location.hostname : 'localhost'}`}
        frameBorder="0"
        allowFullScreen
        scrolling="no"
        className="w-full h-full"
        title={title || "Twitch VOD"}
        onError={() => onError?.("Failed to load Twitch video")}
      />
    </div>
  );
}
