"use client";

import React from "react";

interface DailymotionPlayerProps {
  videoId: string;
  title?: string;
  onError?: (error: string) => void;
}

export function DailymotionPlayer({
  videoId,
  title,
  onError,
}: DailymotionPlayerProps) {
  return (
    <div className="w-full aspect-video bg-black rounded-lg overflow-hidden">
      <iframe
        src={`https://www.dailymotion.com/embed/video/${videoId}`}
        frameBorder="0"
        allow="autoplay; fullscreen"
        title={title || "Dailymotion Video"}
        className="w-full h-full"
        onError={() => onError?.("Failed to load Dailymotion video")}
      />
    </div>
  );
}
