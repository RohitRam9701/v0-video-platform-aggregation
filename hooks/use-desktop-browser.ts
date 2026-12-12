"use client";

/**
 * Desktop browser hook — detects whether OmniVid is running inside the
 * Electron desktop runtime and, if so, exposes the embedded-browser controls.
 *
 * In a plain browser, window.omnvidDesktop is absent, so isDesktop is false
 * and every method is a no-op. This keeps the single "Open in Mainframe"
 * button working on both web and desktop: the renderer picks the right
 * implementation based on the detected runtime.
 */

import { useEffect, useState } from "react";

export interface DesktopNavState {
  canGoBack: boolean;
  canGoForward: boolean;
  url: string;
  loading: boolean;
}

interface DesktopBridge {
  isDesktop: true;
  openInMainframe: (url: string, profileId?: string) => void;
  closeMainframe: () => void;
  back: () => void;
  forward: () => void;
  reload: () => void;
  setBounds: (rect: { x: number; y: number; width: number; height: number }) => void;
  onNavState: (callback: (state: DesktopNavState) => void) => () => void;
}

interface WindowWithDesktop {
  omnvidDesktop?: DesktopBridge;
}

export interface DesktopBrowserApi {
  isDesktop: boolean;
  navState: DesktopNavState;
  open: (url: string, profileId?: string) => void;
  close: () => void;
  back: () => void;
  forward: () => void;
  reload: () => void;
  setBounds: (rect: { x: number; y: number; width: number; height: number }) => void;
}

const EMPTY_NAV: DesktopNavState = {
  canGoBack: false,
  canGoForward: false,
  url: "",
  loading: false,
};

export function useDesktopBrowser(): DesktopBrowserApi {
  const [navState, setNavState] = useState<DesktopNavState>(EMPTY_NAV);

  useEffect(() => {
    const desktop = (window as WindowWithDesktop).omnvidDesktop;
    if (!desktop?.isDesktop) return;
    const off = desktop.onNavState((state) => setNavState(state));
    return off;
  }, []);

  const desktop = (window as WindowWithDesktop).omnvidDesktop;

  return {
    isDesktop: Boolean(desktop?.isDesktop),
    navState,
    open: (url, profileId) => {
      desktop?.openInMainframe(url, profileId);
    },
    close: () => {
      desktop?.closeMainframe();
    },
    back: () => {
      desktop?.back();
    },
    forward: () => {
      desktop?.forward();
    },
    reload: () => {
      desktop?.reload();
    },
    setBounds: (rect) => {
      desktop?.setBounds(rect);
    },
  };
}
