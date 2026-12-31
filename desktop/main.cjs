"use strict";

const { app, BrowserWindow, ipcMain, Menu, shell } = require("electron");
const path = require("path");
const { BrowserViewManager } = require("./browser-view.cjs");
const { startAppServer, stopAppServer } = require("./server.cjs");

const APP_URL = process.env.OMNVID_APP_URL || "";
let mainWindow = null;
let viewManager = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: "#0f0f1a",
    title: "OmniVid",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: "OmniVid",
      submenu: [
        { label: "About OmniVid", role: "about" },
        { type: "separator" },
        { label: "Quit", accelerator: "CmdOrCtrl+Q", click: () => app.quit() },
      ],
    },
    {
      label: "View",
      submenu: [
        { label: "Reload", accelerator: "CmdOrCtrl+R", click: () => mainWindow?.webContents.reload() },
        { label: "Toggle DevTools", accelerator: "F12", click: () => mainWindow?.webContents.toggleDevTools() },
        { type: "separator" },
        { label: "Zoom In", accelerator: "CmdOrCtrl+=", role: "zoomIn" },
        { label: "Zoom Out", accelerator: "CmdOrCtrl+-", role: "zoomOut" },
        { label: "Reset Zoom", accelerator: "CmdOrCtrl+0", role: "resetZoom" },
      ],
    },
  ]));

  viewManager = new BrowserViewManager(mainWindow);
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.on("closed", () => { mainWindow = null; });
}

async function bootAppUrl() {
  if (!mainWindow) return;
  try {
    const url = APP_URL || await startAppServer();
    await mainWindow.loadURL(url);
  } catch (error) {
    console.error("[omnvid] Application startup failed:", error);
    if (mainWindow) {
      await mainWindow.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(
        "<h2>OmniVid could not start</h2><p>" + String(error.message || error) +
        "</p><p>Check the application logs for details.</p>"
      ));
    }
  }
}

ipcMain.on("browser:open", (_e, url, partition) => {
  if (!viewManager || typeof url !== "string" || !/^https?:/i.test(url)) return;
  viewManager.load(url, partition).then(() => viewManager.show()).catch(error => {
    console.error("[omnvid] Browser navigation failed:", error);
  });
});
ipcMain.on("browser:back", () => viewManager?.goBack());
ipcMain.on("browser:forward", () => viewManager?.goForward());
ipcMain.on("browser:reload", () => viewManager?.reload());
ipcMain.on("browser:close", () => viewManager?.hide());
ipcMain.on("browser:set-bounds", (_e, rect) => viewManager?.setBounds(rect));
ipcMain.on("browser:clear-detected-media", () => viewManager?.clearDetectedMedia());
ipcMain.on("browser:download-stream", (_e, options) => viewManager?.downloadStream(options));

app.whenReady().then(async () => {
  createWindow();
  await bootAppUrl();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
      bootAppUrl();
    }
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("before-quit", () => {
  viewManager?.destroy();
  stopAppServer();
});
