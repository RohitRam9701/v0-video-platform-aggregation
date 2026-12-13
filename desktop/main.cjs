"use strict";

/**
 * OmniVid desktop â€” Electron main process.
 *
 * Wraps the existing Next.js OmniVid application in a desktop window and
 * provides the "custom browser": an embedded Chromium (WebContentsView) that
 * loads any video platform's website in a real browser context, with local
 * audio/video and natural input. The browser engine is invisible â€” the user
 * only sees the website in the mainframe.
 *
 * The renderer (Next.js) keeps a single "Open in Mainframe" button. It detects
 * this desktop runtime via the preload bridge and routes the load to the
 * embedded browser instead of the web embed. In a plain browser, the same
 * button uses the web embed. No two buttons, one consistent option.
 *
 * App loading:
 *   - OMNVID_APP_URL set â†’ load that URL (dev: `next dev` on :3000).
 *   - Otherwise â†’ start the bundled Next.js server (packaged app) and load it.
 *   - Fallback â†’ http://localhost:3000.
 */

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

  // Minimal application menu.
  const menu = Menu.buildFromTemplate([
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
        {
          label: "Reload",
          accelerator: "CmdOrCtrl+R",
          click: () => mainWindow?.webContents.reload(),
        },
        {
          label: "Toggle DevTools",
          accelerator: "F12",
          click: () => mainWindow?.webContents.toggleDevTools(),
        },
        { type: "separator" },
        { label: "Zoom In", accelerator: "CmdOrCtrl+=", role: "zoomIn" },
        { label: "Zoom Out", accelerator: "CmdOrCtrl+-", role: "zoomOut" },
        { label: "Reset Zoom", accelerator: "CmdOrCtrl+0", role: "resetZoom" },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);

  viewManager = new BrowserViewManager(mainWindow);

  // Open external links from the app itself in the system browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "deny" };
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

async function bootAppUrl() {
  if (!mainWindow) return;

  try {
    if (APP_URL) {
      await mainWindow.loadURL(APP_URL);
      return;
    }

    const url = await startAppServer();
    await mainWindow.loadURL(url);
  } catch (error) {
    console.error("[omnvid] Application startup failed:", error);

    if (mainWindow) {
      await mainWindow.loadURL(
        "data:text/html;charset=utf-8," +
        encodeURIComponent(
          "<h2>OmniVid could not start</h2><p>" +
          String(error.message || error) +
          "</p><p>Check the application logs for details.</p>"
        )
      );
    }
  }
}

// ---- IPC: embedded browser controls (driven by the renderer) ----

ipcMain.on("browser:open", (_e, url, partition) => {
  if (!viewManager || !url) return;
  viewManager.load(url, partition).then(() => viewManager.show()).catch(() => {});
});

ipcMain.on("browser:back", () => viewManager?.goBack());
ipcMain.on("browser:forward", () => viewManager?.goForward());
ipcMain.on("browser:reload", () => viewManager?.reload());
ipcMain.on("browser:close", () => viewManager?.hide());
ipcMain.on("browser:set-bounds", (_e, rect) => viewManager?.setBounds(rect));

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



