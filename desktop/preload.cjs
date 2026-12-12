"use strict";

/**
 * Preload — exposes a minimal, safe bridge to the renderer as
 * window.omnvidDesktop. The renderer uses it to detect the desktop runtime and
 * to drive the embedded browser. In a plain browser this object is absent, so
 * the renderer falls back to the web embed automatically.
 */

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("omnvidDesktop", {
  isDesktop: true,

  // Open a platform website in the embedded browser (custom browser surface).
  // profileId selects a per-profile session partition for persistent storage.
  openInMainframe: (url, profileId) =>
    ipcRenderer.send("browser:open", url, profileId),
  closeMainframe: () => ipcRenderer.send("browser:close"),

  back: () => ipcRenderer.send("browser:back"),
  forward: () => ipcRenderer.send("browser:forward"),
  reload: () => ipcRenderer.send("browser:reload"),

  // Position the embedded browser over the mainframe area (window coords).
  setBounds: (rect) => ipcRenderer.send("browser:set-bounds", rect),

  // Subscribe to navigation state updates from the embedded browser.
  onNavState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on("omnvid:browser-nav-state", handler);
    return () => ipcRenderer.removeListener("omnvid:browser-nav-state", handler);
  },
});
