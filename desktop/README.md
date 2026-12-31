# OmniVid Desktop (Electron)

A downloadable desktop application that wraps the existing OmniVid Next.js
app and adds an **embedded Chromium browser** ("custom browser") for the
**Open in Mainframe** feature.

The desktop app loads any video platform's website in a real browser context
(`WebContentsView`) with **local audio/video, natural mouse/keyboard/scroll,
and no toolbar or address bar**. The browser engine is invisible — the user
only sees the website in the mainframe.

## How it maps to the architecture decision

| Component | Responsibility |
| --- | --- |
| Shared OmniVid frontend (Next.js) | UI, workspaces, directory, platform selection |
| `desktop/main.cjs` | Electron main process: window, IPC, app loading |
| `desktop/browser-view.cjs` | The embedded Chromium (`WebContentsView`) — the custom browser |
| `desktop/preload.cjs` | Safe bridge (`window.omnvidDesktop`) for runtime detection |
| `desktop/server.cjs` | Starts the bundled Next.js server for the packaged app |
| `hooks/use-desktop-browser.ts` | Renderer hook: detects desktop runtime, drives the browser |

**One button, two runtimes.** The same **Open in Mainframe** option exists
everywhere. The renderer detects its runtime via `window.omnvidDesktop`:

- **Desktop (Electron):** loads the site in the embedded Chromium
  (`WebContentsView`) — full browser support, local playback, custom
  Back/Forward/Reload controls, per-profile persistent storage.
- **Web (browser):** loads the site through the hidden-browser embed
  (`/api/embed`) — web embedding with browser restrictions.

## Run in development

1. Start the Next.js dev server in one terminal:
   ```bash
   pnpm dev
   ```
2. Start Electron in another (it loads `http://localhost:3000`):
   ```bash
   pnpm desktop:dev
   ```

## Run the packaged build locally

Build Next.js, then launch Electron (it starts the bundled Next.js server
automatically):
```bash
pnpm desktop:start
```

## Build a downloadable Windows installer

Run on **Windows** (or a CI runner with Windows):
```bash
pnpm install      # downloads the Electron binary + build tools
pnpm desktop:start # ensure the Next.js build exists (.next)
pnpm dist         # produces release/OmniVid Setup X.X.X.exe (NSIS)
```

The installer is written to `release/`. `electron-builder` is configured for
Windows (NSIS). macOS (`dmg`) and Linux (`AppImage`) targets are also
configured.

> **Note on the Electron binary:** the Electron binary downloads from GitHub
> release assets during `pnpm install`. In restricted/offline environments the
> download may be blocked; run the install on a machine with normal internet
> access (or set `ELECTRON_MIRROR` to a reachable mirror).

## Custom browser features

- **Always available, appears on demand:** the `WebContentsView` is created on
  the first "Open in Mainframe" and kept alive (sessions persist); hidden when
  not in use.
- **Custom navigation controls:** Back, Forward, Reload in the mainframe header
  drive the embedded browser.
- **Per-profile storage:** each profile uses its own session partition, so
  cookies, logins and history persist per profile.
- **Local playback:** audio/video render locally on the user's machine — no
  remote streaming.
- **Popups & external links:** new-window targets load inside the same surface;
  external protocols (mailto:, etc.) open in the system browser.

## Adding a custom app icon

Place a `512x512` icon and reference it in `package.json` → `build.win.icon`
(`.ico` or `.png`). Without one, electron-builder uses the default Electron
icon.

## Master Player media detection

The Master Player Electron browser attaches a Chromium DevTools Protocol network
observer (desktop/media-detector.cjs) to its WebContentsView. It detects direct
video/audio requests, HLS (.m3u8) and DASH (.mpd) manifests, and common media
segments (.ts, .m4s). Accessible HLS master playlists are parsed for variant
resolutions, bandwidths and audio-language groups. DASH manifests are parsed
for video representations and audio adaptation metadata. A page-level observer
also reports HTML video/audio elements, including blob-backed current sources,
dimensions, duration, playback state and exposed track metadata.

The detector reports metadata through the narrow preload IPC bridge. It does
not expose arbitrary Electron APIs to the page. Master Player uses the
standalone search-engine directory for manual navigation and does not call
Atlas automated search endpoints.

### Stream downloads

The desktop app bundles FFmpeg and can download accessible HLS/DASH manifests
with a selected HLS rendition, an exposed audio track/language, and MP4, MKV,
WebM, MP3 or M4A output. DASH quality selection applies a no-upscale output
resolution filter to the selected source stream. FFmpeg uses the active browser
session cookies and page referrer where available. Direct audio/video files
continue to use the safe download endpoint.

This does not guarantee compatibility with every provider or manifest variant.
DRM decryption and access-control bypass are not supported. Network visibility
varies by site; some requests appear only after playback starts or quality
changes. Opening Chromium DevTools may detach the network observer because
Electron's debugger protocol is a single attached debugging session.
