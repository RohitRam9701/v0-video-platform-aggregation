"use client";

import React, { useEffect, useRef } from "react";

interface YouTubePlayerProps {
  videoId: string;
  title?: string;
  onError?: (error: string) => void;
}

export function YouTubePlayer({ videoId, title, onError }: YouTubePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const loadedRef = useRef(false);

  useEffect(() => {
    // Load YouTube IFrame API script if not already loaded
    if (!window.YT && !loadedRef.current) {
      loadedRef.current = true;
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      document.body.appendChild(tag);
    }

    // Create player once API is ready
    const createPlayer = () => {
      if (containerRef.current && window.YT) {
        try {
          new window.YT.Player(containerRef.current, {
            height: "100%",
            width: "100%",
            videoId: videoId,
            playerVars: {
              autoplay: 0,
              controls: 1,
              modestbranding: 1,
              rel: 0,
              fs: 1,
            },
            events: {
              onError: (event: any) => {
                console.log("[v0] YouTube player error:", event.data);
                onError?.("Failed to load YouTube video");
              },
            },
          });
        } catch (err) {
          console.error("[v0] YouTube player creation failed:", err);
          onError?.("YouTube player initialization failed");
        }
      }
    };

    if (window.YT && window.YT.Player) {
      createPlayer();
    } else {
      // Wait for API to be ready
      window.onYouTubeIframeAPIReady = createPlayer;
    }

    return () => {
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
      }
    };
  }, [videoId, onError]);

  return (
    <div
      ref={containerRef}
      className="w-full aspect-video bg-black rounded-lg overflow-hidden"
      id={`youtube-player-${videoId}`}
    />
  );
}
