"use strict";

/**
 * BrowserViewManager — manages the embedded Chromium surface (WebContentsView).
 *
 * This is the "custom browser": a real Chromium engine rendered inside the
 * desktop app with no toolbar or address bar. It is created on demand when the
 * user clicks "Open in Mainframe" and kept alive (so sessions, cookies and
 * history persist) until the app quits. It is hidden when not in use, so it
 * "appears only when opened" while always being available.
 *
 * Per-profile storage: each profile gets its own session partition, so cookies,
 * logins and history persist per profile. Switching profiles recreates the view
 * against the new partition.
 *
 * Electron 30+ WebContentsView API: a WebContentsView is attached to the
 * window's contentView and positioned with setBounds.
 */

const { WebContentsView, shell } = require("electron");

class BrowserViewManager {
  constructor(win) {
    this.win = win;
    this.view = null;
    this.partition = "omnvid-browser-default";
    this.bounds = { x: 0, y: 0, width: 0, height: 0 };
    this.currentUrl = "";
  }

  /** Create the view for a given session partition (idempotent). */
  ensure(partition) {
    if (this.view) return;
    this.partition = partition || "omnvid-browser-default";
    this.view = new WebContentsView({
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        // Isolated session storage per profile.
        partition: this.partition,
      },
    });

    const wc = this.view.webContents;

    // Load popups / new-window targets inside the same surface (like a browser
    // opening a link in the current tab) instead of opening new OS windows.
    wc.setWindowOpenHandler(({ url }) => {
      if (/^https?:/i.test(url)) {
        this.load(url).catch(() => {});
        return { action: "deny" };
      }
      return { action: "deny" };
    });

    // External protocols (mailto:, tel:, etc.) open in the system browser.
    wc.on("will-navigate", (event, url) => {
      if (!/^https?:/i.test(url)) {
        event.preventDefault();
        shell.openExternal(url);
      }
    });

    wc.on("did-start-navigation", (_e, url) => {
      this.currentUrl = url;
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
    try {
      this.win.contentView.addChildView(this.view);
    } catch (err) {
      // View already attached or window not ready.
    }
    this.applyBounds();
  }

  detach() {
    if (!this.view || !this.win.contentView) return;
    try {
      this.win.contentView.removeChildView(this.view);
    } catch (_) {
      // ignore
    }
  }

  applyBounds() {
    if (!this.view) return;
    this.view.setBounds(this.bounds);
  }

  setBounds(rect) {
    if (!rect) return;
    this.bounds = {
      x: Math.round(rect.x) || 0,
      y: Math.round(rect.y) || 0,
      width: Math.round(rect.width) || 0,
      height: Math.round(rect.height) || 0,
    };
    this.applyBounds();
  }

  /** Load a URL, recreating the view if the profile partition changed. */
  async load(url, partition) {
    const part = partition || "omnvid-browser-default";
    if (this.view && this.partition !== part) {
      this.destroy();
    }
    if (!this.view) {
      this.ensure(part);
    }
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

  isVisible() {
    return Boolean(this.view);
  }

  /** Push navigation state (back/forward availability) to the renderer. */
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
    if (this.view) {
      try {
        this.view.webContents.close();
      } catch (_) {
        // ignore
      }
      this.view = null;
    }
  }
}

module.exports = { BrowserViewManager };
