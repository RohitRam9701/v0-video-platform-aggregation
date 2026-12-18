// Regression test for the VideoCard playback routing (Dailymotion "Forbidden"
// follow-up). Videos that CAN be embedded open the built-in player (onPlay);
// videos that CANNOT be embedded (e.g. Dailymotion without a Player ID, which
// 403s on embed) must NOT call onPlay and instead open in the app's in-app
// browser (the mainframe web view), signalled by the "Opens in the in-app
// browser" corner indicator — not open a new browser tab.
//
// Run with: corepack pnpm test:render-video (see package.json) — or directly:
//   npx tsx test/video-card-routing.test.tsx
import { register } from "node:module";
import { JSDOM } from "jsdom";

register(new URL("./alias-loader.mjs", import.meta.url));

// --- jsdom browser globals (React needs a real DOM) ---
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
  url: "http://localhost/",
  pretendToBeVisual: true,
});
const w = dom.window;
(globalThis as any).window = w;
(globalThis as any).document = w.document;
Object.defineProperty(globalThis, "navigator", { value: w.navigator, configurable: true });
(globalThis as any).HTMLElement = w.HTMLElement;
(globalThis as any).Element = w.Element;
(globalThis as any).Node = w.Node;
(globalThis as any).DocumentFragment = w.DocumentFragment;
(globalThis as any).getComputedStyle = w.getComputedStyle.bind(w);
(globalThis as any).requestAnimationFrame = w.requestAnimationFrame.bind(w);
(globalThis as any).cancelAnimationFrame = w.cancelAnimationFrame.bind(w);
(globalThis as any).MutationObserver = w.MutationObserver;
(globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
(globalThis as any).matchMedia = (q: string) => ({
  matches: false, media: q, addListener() {}, removeListener() {},
  addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; },
});
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom 31 strictly rejects some synthetic events; swallow the IDL type error.
const _origDispatch = w.EventTarget.prototype.dispatchEvent;
w.EventTarget.prototype.dispatchEvent = function (evt: Event) {
  try {
    return _origDispatch.call(this, evt);
  } catch {
    return true;
  }
};
for (const key of Object.getOwnPropertyNames(w)) {
  if (key in globalThis) continue;
  try {
    (globalThis as any)[key] = (w as any)[key];
  } catch {
    /* ignore */
  }
}

// Mock /api/status so any provider-status fetch resolves cleanly.
(globalThis as any).fetch = async () => ({ ok: true, json: async () => ({ providers: [] }) });

async function main() {
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { setHydrated } = await import("@/lib/hydration");
  const { VideoCard } = await import("@/components/video-card");
  const { OmnvidProvider, useOmnvid } = await import("@/hooks/use-omnvid-state");
  const { canEmbed } = await import("@/lib/media");

  function MainframeProbe() {
    const { mainframeUrl } = useOmnvid();
    return <span data-mainframe-url>{mainframeUrl ?? ""}</span>;
  }

  setHydrated(true);

  const base = {
    id: "dailymotion:x1",
    platformId: "dailymotion",
    title: "A Dailymotion video",
    creator: "Someone",
    url: "https://www.dailymotion.com/video/x1",
    isLive: false,
    kind: "long" as const,
  };

  async function renderAndClick(item: any, onPlay: () => void) {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <OmnvidProvider>
          <VideoCard item={item} onPlay={onPlay} />
          <MainframeProbe />
        </OmnvidProvider>,
      );
    });
    await act(async () => {});
    const button = container.querySelector("button");
    if (!button) {
      console.error("FAIL: no clickable button rendered");
      await act(async () => { root.unmount(); });
      container.remove();
      return { ok: false, hasIndicator: false, mainframeUrl: "" };
    }
    await act(async () => {
      button.click();
    });
    await act(async () => {});
    const hasIndicator =
      container.querySelector('[title="Opens in the in-app browser"]') !== null;
    const mainframeUrl = container.querySelector("[data-mainframe-url]")?.textContent ?? "";
    await act(async () => { root.unmount(); });
    container.remove();
    return { ok: true, hasIndicator, mainframeUrl };
  }

  // 1) Embeddable video -> clicking calls onPlay (built-in player).
  const embeddable = { ...base, embedUrl: "https://geo.dailymotion.com/player/p.html?video=x1" };
  if (canEmbed(embeddable) !== true) {
    console.error("FAIL [embeddable]: canEmbed should be true with embedUrl");
    process.exit(1);
  }
  let played = 0;
  const r1 = await renderAndClick(embeddable, () => { played++; });
  if (r1.ok && played === 1) {
    console.log("PASS [embeddable]: click opens the built-in player (onPlay called)");
  } else {
    console.error(`FAIL [embeddable]: onPlay calls = ${played} (expected 1)`);
    process.exit(1);
  }

  // 2) Non-embeddable video (Dailymotion, no Player ID) -> clicking must NOT
  //    call onPlay and must show the in-app-browser indicator.
  const plain = { ...base, embedUrl: undefined };
  if (canEmbed(plain) !== false) {
    console.error("FAIL [non-embeddable]: canEmbed should be false without embedUrl");
    process.exit(1);
  }
  let played2 = 0;
  const r2 = await renderAndClick(plain, () => { played2++; });
  if (r2.ok && played2 === 0 && r2.hasIndicator && r2.mainframeUrl === plain.url) {
    console.log(
      "PASS [non-embeddable]: click opens the in-app browser and shows its indicator",
    );
  } else {
    console.error(
      `FAIL [non-embeddable]: onPlay calls = ${played2} (expected 0), indicator = ${r2.hasIndicator}, mainframe URL = ${r2.mainframeUrl || "none"}`,
    );
    process.exit(1);
  }

  console.log("\nAll video-card routing checks passed.");
  process.exit(0);
}

main().catch((err) => {
  console.error("FAIL: threw ->", err);
  process.exit(1);
});
