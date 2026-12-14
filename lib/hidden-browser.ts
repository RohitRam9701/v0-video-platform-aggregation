/**
 * Hidden browser — a headless Chromium that runs server-side, completely
 * invisible to the user. It loads a target website in a real browser engine
 * on the app's own origin, renders it, and returns the rendered HTML. Because
 * the page is served from our origin (not the target's), the target's
 * X-Frame-Options / frame-ancestors header no longer blocks it — this is the
 * "browser in browser" approach.
 *
 * This module is SERVER-ONLY. It must never be imported by a client component
 * (Playwright + the browser binary must stay out of the browser bundle).
 *
 * Graceful degradation: if the browser engine cannot launch (e.g. the host
 * lacks the required system libraries), every function reports unavailable
 * and callers fall back to a plain iframe. The app never crashes because of
 * the hidden browser.
 */

import { chromium as playwrightChromium, type Browser, type BrowserContext } from "playwright-core";
import sparticuzChromium from "@sparticuz/chromium";

let browserPromise: Promise<Browser | null> | null = null;
let browserUnavailable = false;

/** Launch (once) and cache the hidden browser. Returns null if unavailable. */
async function getBrowser(): Promise<Browser | null> {
  if (browserUnavailable) return null;
  if (browserPromise) return browserPromise;

  browserPromise = (async () => {
    try {
      const executablePath = await sparticuzChromium.executablePath();
      const browser = await playwrightChromium.launch({
        executablePath,
        args: sparticuzChromium.args,
        headless: true,
      });
      // Keep the process responsive; disconnect leaves it usable.
      browser.on("disconnected", () => {
        browserPromise = null;
      });
      return browser;
    } catch (err) {
      // The engine can't run here (missing system libs, sandbox limits, etc.).
      // Remember the failure so we don't retry on every request, and let the
      // caller fall back to a direct iframe.
      browserUnavailable = true;
      browserPromise = null;
      // Visible in server logs only — never reaches the client.
      console.warn("[hidden-browser] unavailable, falling back to direct embed:", err instanceof Error ? err.message : err);
      return null;
    }
  })();

  return browserPromise;
}

/** Whether the hidden browser is (or can be) available. */
export function isHiddenBrowserAvailable(): boolean {
  return !browserUnavailable;
}

/**
 * Render a target URL to a full HTML document using the hidden browser.
 * Returns the rendered HTML string, or null if the browser is unavailable or
 * the page could not be loaded (caller should fall back to a direct embed).
 */
export async function renderPageHtml(
  targetUrl: string,
  { timeout = 20000 }: { timeout?: number } = {},
): Promise<string | null> {
  if (browserUnavailable) return null;

  const browser = await getBrowser();
  if (!browser) return null;

  let context: BrowserContext | null = null;
  let page = null;
  try {
    context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent:
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      locale: "en-US",
    });
    page = await context.newPage();
    await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout });
    // Give client-side scripts a brief moment to render before capturing.
    try {
      await page.waitForLoadState("networkidle", { timeout: 6000 });
    } catch {
      // networkidle often never settles on long-polling sites; the DOM is
      // already usable, so a timeout here is fine.
    }
    return await page.content();
  } catch (err) {
    console.warn("[hidden-browser] render failed, falling back:", err instanceof Error ? err.message : err);
    return null;
  } finally {
    try {
      await context?.close();
    } catch {
      // ignore close errors
    }
  }
}

/** Stop the hidden browser (used on server shutdown / tests). */
export async function closeHiddenBrowser(): Promise<void> {
  if (browserPromise) {
    try {
      const browser = await browserPromise;
      await browser?.close();
    } catch {
      // ignore
    }
    browserPromise = null;
  }
}
