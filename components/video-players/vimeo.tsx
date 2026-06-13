"use client";

import React, { useEffect } from "react";

interface VimeoPlayerProps {
  videoId: string;
  title?: string;
  onError?: (error: string) => void;
}

export function VimeoPlayer({ videoId, title, onError }: VimeoPlayerProps) {
  useEffect(() => {
    // Load Vimeo Player API if not already loaded
    if (!window.Vimeo) {
      const script = document.createElement("script");
      script.src = "https://player.vimeo.com/api/player.js";
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  return (
    <div className="w-full aspect-video bg-black rounded-lg overflow-hidden">
      <iframe
        src={`https://player.vimeo.com/video/${videoId}?badge=0&amp;autopause=0&amp;player_id=0&amp;app_id=58479`}
        frameBorder="0"
        allow="autoplay; fullscreen; picture-in-picture"
        title={title || "Vimeo Video"}
        className="w-full h-full"
        onError={() => onError?.("Failed to load Vimeo video")}
      />
    </div>
  );
}
