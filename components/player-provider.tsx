"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { VideoPlayerModal } from "@/components/video-player-modal";
import type { Video } from "@/lib/providers/types";

interface PlayerContextValue {
  play: (video: Video) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [video, setVideo] = useState<Video | null>(null);
  const play = useCallback((v: Video) => setVideo(v), []);
  const value = useMemo(() => ({ play }), [play]);
  return (
    <PlayerContext.Provider value={value}>
      {children}
      <VideoPlayerModal video={video} onClose={() => setVideo(null)} />
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}
