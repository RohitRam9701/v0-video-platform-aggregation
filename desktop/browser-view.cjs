"use strict";

const { WebContentsView, shell } = require("electron");
const { MediaDetector } = require("./media-detector.cjs");
const { MediaDownloadManager } = require("./media-download-manager.cjs");

class BrowserViewManager {
  constructor(win) {
    this.win = win;
    this.view = null;
    this.partition = "omnvid-browser-default";
    this.bounds = { x: 0, y: 0, width: 0, height: 0 };
    this.currentUrl = "";
    this.detector = null;
  }

  ensure(partition) {
    if (this.view) return;
    this.partition = partition || "omnvid-browser-default";
    this.view = new WebContentsView({
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        partition: this.partition,
      },
    });

    const wc = this.view.webContents;
    this.detector = new MediaDetector(wc, payload => {
      if (!this.win.isDestroyed() && !this.win.webContents.isDestroyed()) {
        this.win.webContents.send("omnvid:browser-media", payload);
      }
    });
    this.detector.attach();
    this.downloadManager = new MediaDownloadManager(this.win, wc, payload => {
      if (!this.win.isDestroyed() && !this.win.webContents.isDestroyed()) {
        this.win.webContents.send("omnvid:browser-media", payload);
      }
    });
    wc.on("dom-ready", () => this.detector?.installPageInspector());
    wc.on("did-finish-load", () => this.detector?.installPageInspector());

    wc.setWindowOpenHandler(({ url }) => {
      if (/^https?:/i.test(url)) {
        this.load(url).catch(() => {});
      }
      return { action: "deny" };
    });

    wc.on("will-navigate", (event, url) => {
      if (!/^https?:/i.test(url)) {
        event.preventDefault();
        shell.openExternal(url);
      }
    });

    wc.on("did-start-navigation", (_e, url, _inPlace, isMainFrame) => {
      this.currentUrl = url;
      if (isMainFrame) this.detector?.clear();
      this.emitState(true);
    });
    wc.on("did-navigate", (_e, url) => {
      this.currentUrl = url;
      this.emitState(false);
    });
    wc.on("did-navigate-in-page", (_e, url) => {
      this.currentUrl = url;
      this.emitState(false);
    });
    wc.on("did-stop-loading", () => this.emitState(false));

    this.attach();
  }

  attach() {
    if (!this.view || !this.win.contentView) return;
    try { this.win.contentView.addChildView(this.view); } catch { /* already attached */ }
    this.applyBounds();
  }

  detach() {
    if (!this.view || !this.win.contentView) return;
    try { this.win.contentView.removeChildView(this.view); } catch { /* ignore */ }
  }

  applyBounds() {
    if (this.view) this.view.setBounds(this.bounds);
  }

  setBounds(rect) {
    if (!rect) return;
    this.bounds = {
      x: Math.max(0, Math.round(rect.x) || 0),
      y: Math.max(0, Math.round(rect.y) || 0),
      width: Math.max(0, Math.round(rect.width) || 0),
      height: Math.max(0, Math.round(rect.height) || 0),
    };
    this.applyBounds();
  }

  async load(url, partition) {
    const part = partition || "omnvid-browser-default";
    if (this.view && this.partition !== part) this.destroy();
    if (!this.view) this.ensure(part);
    await this.view.webContents.loadURL(url);
    this.currentUrl = url;
    this.emitState(true);
  }

  goBack() {
    if (this.view?.webContents.canGoBack()) this.view.webContents.goBack();
  }

  goForward() {
    if (this.view?.webContents.canGoForward()) this.view.webContents.goForward();
  }

  reload() {
    this.view?.webContents.reload();
  }

  show() {
    if (this.view) {
      this.attach();
      this.applyBounds();
    }
  }

  hide() {
    this.detach();
  }

  clearDetectedMedia() {
    this.detector?.clear();
  }

  downloadStream(options) {
    const manifest = this.detector?.getItem(options?.manifestUrl);
    const reject = message => {
      if (!this.win.isDestroyed() && !this.win.webContents.isDestroyed()) {
        this.win.webContents.send("omnvid:browser-media", { type: "media-download-status", id: "blocked-" + Date.now(), status: "error", message });
      }
    };
    if (!manifest || !["hls", "dash"].includes(manifest.kind)) {
      reject("Download is available only for a detected HLS or DASH manifest.");
      return;
    }
    if (!manifest.details) {
      reject("The manifest is still being analyzed. Wait for its stream metadata before downloading.");
      return;
    }
    if (manifest.details.drmProtected) {
      reject("This manifest advertises DRM-protected media. OmniVid will not decrypt or download it.");
      return;
    }
    return this.downloadManager?.download(options);
  }

  emitState(loading) {
    if (!this.view || !this.win.webContents) return;
    this.win.webContents.send("omnvid:browser-nav-state", {
      canGoBack: this.view.webContents.canGoBack(),
      canGoForward: this.view.webContents.canGoForward(),
      url: this.currentUrl,
      loading: Boolean(loading),
    });
  }

  destroy() {
    this.downloadManager?.destroy();
    this.downloadManager = null;
    if (this.detector) {
      this.detector.destroy();
      this.detector = null;
    }
    if (this.view) {
      try { this.view.webContents.close(); } catch { /* ignore */ }
      this.view = null;
    }
  }
}

module.exports = { BrowserViewManager };
