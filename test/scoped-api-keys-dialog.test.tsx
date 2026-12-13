// Reproduction / regression test for the scoped API-keys dialog crash.
//
// When the "API: Needs key" chip is clicked, PlatformsTab opens
// ProfileApiKeysDialog with a `providerId`. The dialog derives `providers`
// via `allProviders.filter(...)`. Without memoization that returns a NEW
// array every render, which made the draft pre-fill useEffect (dep: providers)
// loop forever -> "Maximum update depth exceeded" -> client-side exception.
//
// This renders the real component (scoped) under jsdom and asserts it does NOT
// throw. Run with: npx tsx test/repro-scoped-dialog.tsx
import { register } from "node:module";
import { JSDOM } from "jsdom";

register(new URL("./alias-loader.mjs", import.meta.url));

// --- jsdom browser globals (React + Radix need a real DOM) ---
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

// jsdom 31 strictly rejects some synthetic events Radix dispatches; wrap
// dispatchEvent to swallow that IDL type error so the real loop (if any)
// surfaces as React's "Maximum update depth exceeded" instead.
const _origDispatch = w.EventTarget.prototype.dispatchEvent;
w.EventTarget.prototype.dispatchEvent = function (evt: Event) {
  try {
    return _origDispatch.call(this, evt);
  } catch {
    return true;
  }
};

// Copy all jsdom window globals (DOM constructors Radix references —
// NodeFilter, HTMLInputElement, DOMRect, event types…) onto globalThis,
// skipping anything Node already defines.
for (const key of Object.getOwnPropertyNames(w)) {
  if (key in globalThis) continue;
  try {
    (globalThis as any)[key] = (w as any)[key];
  } catch {
    /* some window props are non-transferable; ignore */
  }
}

// --- Mock the /api/status fetch that useProviderStatus (SWR) calls ---
(globalThis as any).fetch = async (url: string) => {
  const u = String(url);
  if (u.includes("/api/status")) {
    return {
      ok: true,
      json: async () => ({
        providers: [
          {
            id: "youtube",
            name: "YouTube",
            requiredEnv: ["YOUTUBE_API_KEY"],
            configured: false,
            feeds: ["trending", "search"],
            search: true,
            countries: "all",
          },
          {
            id: "vimeo",
            name: "Vimeo",
            requiredEnv: ["VIMEO_ACCESS_TOKEN"],
            configured: false,
            feeds: ["trending"],
            search: false,
            countries: "all",
          },
        ],
      }),
    };
  }
  return { ok: false, json: async () => ({}) };
};

async function main() {
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");

  const { setHydrated } = await import("@/lib/hydration");
  const { getAccount } = await import("@/lib/profile-store");
  const { ProfileApiKeysDialog } = await import("@/components/omnvid/profile-api-keys-dialog");
  const { PlatformsTab } = await import("@/components/platforms-tab");
  const { OmnvidProvider } = await import("@/hooks/use-omnvid-state");

  setHydrated(true);
  const account = getAccount();
  const ownerProfile = account.profiles.find((p: any) => p.id === account.ownerProfileId)!;

  async function renderScoped(providerId: string | null, label: string) {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    let thrown: unknown = null;
    try {
      await act(async () => {
        root.render(
          <ProfileApiKeysDialog
            profile={ownerProfile}
            open={true}
            onOpenChange={() => {}}
            providerId={providerId}
          />,
        );
      });
      // Flush any further effects / state updates.
      await act(async () => {
        /* allow microtasks */
      });
    } catch (err) {
      thrown = err;
    }
    if (thrown) {
      await act(async () => {
        root.unmount();
      });
      container.remove();
      console.error(`FAIL [${label}]: threw ->`, thrown);
      return false;
    }
    console.log(`PASS [${label}]: rendered without throwing`);
    // Deny-list default: every provider's Access checkbox is ON (checked).
    // Radix Dialog renders in a portal on document.body, so query the body.
    const accessCheckboxes = Array.from(
      document.body.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
    );
    const allOn = accessCheckboxes.length > 0 && accessCheckboxes.every((c) => c.checked);
    if (allOn) {
      console.log(`PASS [${label}]: provider access defaults ON (deny-list empty)`);
    } else {
      console.error(`FAIL [${label}]: access checkbox not default ON`);
      await act(async () => {
        root.unmount();
      });
      container.remove();
      return false;
    }
    await act(async () => {
      root.unmount();
    });
    container.remove();
    return true;
  }

  const okScoped = await renderScoped("youtube", "scoped youtube");
  const okOverview = await renderScoped(null, "overview (all)");

  // PlatformsTab: each API platform card has an expandable inline API section.
  let okPlatforms = false;
  try {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <OmnvidProvider>
          <PlatformsTab
            country="WORLD"
            setCountry={() => {}}
            platform={null}
            onSelectPlatform={() => {}}
          />
        </OmnvidProvider>,
      );
    });
    await act(async () => {});
    // At least one "API details" expandable section should be present.
    okPlatforms = (container.textContent ?? "").includes("API details");
    console.log(
      `${okPlatforms ? "PASS" : "FAIL"} [platforms tab]: expandable API section present`,
    );
    await act(async () => {
      root.unmount();
    });
    container.remove();
  } catch (err) {
    console.error("FAIL [platforms tab]: threw ->", err);
    okPlatforms = false;
  }

  if (okScoped && okOverview && okPlatforms) {
    console.log("\nAll render checks passed — no infinite-loop / client-side exception.");
    process.exit(0);
  } else {
    console.log("\nRender check FAILED.");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Unexpected harness error:", err);
  process.exit(2);
});
