"use client";

import { useCallback, useEffect, useState } from "react";

export interface DesktopNavState {
  canGoBack: boolean;
  canGoForward: boolean;
  url: string;
  loading: boolean;
}

export interface DesktopMediaItem {
  id: string;
  url: string;
  kind: "video" | "audio" | "hls" | "dash" | "segment" | "media" | "player";
  mimeType: string;
  status: string;
  httpStatus: number | null;
  source: string;
  firstSeenAt: string;
  lastSeenAt: string;
  details?: {
    variants?: Array<{ url: string; bandwidth: number | null; resolution: string | null; codecs: string | null; audioGroup: string | null }>;
    audioTracks?: Array<{ url?: string; name?: string | null; language?: string | null; isDefault?: boolean; bandwidth?: number | null }>;
    representations?: Array<{ id: string | null; mimeType: string | null; bandwidth: number | null; width: number | null; height: number | null; codecs: string | null }>;
  } | null;
  player?: { tag: string; src: string; currentSrc: string; duration: number | null; width: number; height: number; readyState: number; paused: boolean; tracks: Array<{ type: string; language: string; label: string; enabled?: boolean; mode?: string }> } | null;
}

interface DesktopBridge {
  isDesktop: true;
  openInMainframe: (url: string, profileId?: string) => void;
  closeMainframe: () => void;
  back: () => void;
  forward: () => void;
  reload: () => void;
  setBounds: (rect: { x: number; y: number; width: number; height: number }) => void;
  clearDetectedMedia: () => void;
  onNavState: (callback: (state: DesktopNavState) => void) => () => void;
  onMediaDetected: (callback: (payload: { type: string; items?: DesktopMediaItem[]; status?: string; message?: string }) => void) => () => void;
}

interface WindowWithDesktop { omnvidDesktop?: DesktopBridge; }

export interface DesktopBrowserApi {
  isDesktop: boolean;
  navState: DesktopNavState;
  detectedMedia: DesktopMediaItem[];
  detectorStatus: string;
  detectorMessage: string;
  open: (url: string, profileId?: string) => void;
  close: () => void;
  back: () => void;
  forward: () => void;
  reload: () => void;
  clearDetectedMedia: () => void;
  setBounds: (rect: { x: number; y: number; width: number; height: number }) => void;
}

const EMPTY_NAV: DesktopNavState = { canGoBack: false, canGoForward: false, url: "", loading: false };

export function useDesktopBrowser(): DesktopBrowserApi {
  const [navState, setNavState] = useState<DesktopNavState>(EMPTY_NAV);
  const [detectedMedia, setDetectedMedia] = useState<DesktopMediaItem[]>([]);
  const [detectorStatus, setDetectorStatus] = useState("starting");
  const [detectorMessage, setDetectorMessage] = useState("");

  useEffect(() => {
    const desktop = (window as WindowWithDesktop).omnvidDesktop;
    if (!desktop?.isDesktop) return;
    const offNav = desktop.onNavState(setNavState);
    const offMedia = desktop.onMediaDetected(payload => {
      if (payload.type === "media-detected" && Array.isArray(payload.items)) {
        setDetectedMedia(payload.items);
      } else if (payload.type === "detector-status") {
        setDetectorStatus(payload.status || "unknown");
        setDetectorMessage(payload.message || "");
      }
    });
    setDetectorStatus("monitoring");
    return () => { offNav(); offMedia(); };
  }, []);

  const open = useCallback((url: string, profileId?: string) => {
    (window as WindowWithDesktop).omnvidDesktop?.openInMainframe(url, profileId);
  }, []);
  const close = useCallback(() => {
    (window as WindowWithDesktop).omnvidDesktop?.closeMainframe();
  }, []);
  const back = useCallback(() => {
    (window as WindowWithDesktop).omnvidDesktop?.back();
  }, []);
  const forward = useCallback(() => {
    (window as WindowWithDesktop).omnvidDesktop?.forward();
  }, []);
  const reload = useCallback(() => {
    (window as WindowWithDesktop).omnvidDesktop?.reload();
  }, []);
  const clearDetectedMedia = useCallback(() => {
    setDetectedMedia([]);
    (window as WindowWithDesktop).omnvidDesktop?.clearDetectedMedia();
  }, []);
  const setBounds = useCallback((rect: { x: number; y: number; width: number; height: number }) => {
    (window as WindowWithDesktop).omnvidDesktop?.setBounds(rect);
  }, []);

  return {
    isDesktop: typeof window !== "undefined" && Boolean((window as WindowWithDesktop).omnvidDesktop?.isDesktop),
    navState, detectedMedia, detectorStatus, detectorMessage,
    open, close, back, forward, reload, clearDetectedMedia, setBounds,
  };
}
