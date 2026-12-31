"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("omnvidDesktop", {
  isDesktop: true,
  openInMainframe: (url, profileId) => ipcRenderer.send("browser:open", url, profileId),
  closeMainframe: () => ipcRenderer.send("browser:close"),
  back: () => ipcRenderer.send("browser:back"),
  forward: () => ipcRenderer.send("browser:forward"),
  reload: () => ipcRenderer.send("browser:reload"),
  setBounds: (rect) => ipcRenderer.send("browser:set-bounds", rect),
  clearDetectedMedia: () => ipcRenderer.send("browser:clear-detected-media"),
  downloadStream: (options) => ipcRenderer.send("browser:download-stream", options),
  onNavState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on("omnvid:browser-nav-state", handler);
    return () => ipcRenderer.removeListener("omnvid:browser-nav-state", handler);
  },
  onMediaDetected: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on("omnvid:browser-media", handler);
    return () => ipcRenderer.removeListener("omnvid:browser-media", handler);
  },
});
