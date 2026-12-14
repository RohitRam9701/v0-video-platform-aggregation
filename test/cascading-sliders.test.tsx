// Regression / feature test for the cascading category sliders in the Browse
// mainframe:
//   • Category slider is always present.
//   • Subcategory slider appears ONLY when a category is selected.
//   • Related-terms slider appears ONLY when a subcategory is selected.
// Each level uses the same slider format and renders in sequence (not fixed).
//
// Renders the real CategoryBrowseView under jsdom + OmnvidProvider with a
// mocked feed fetch, and asserts the conditional appearance without crashing.
// Run with: pnpm test:render-cascade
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
for (const key of Object.getOwnPropertyNames(w)) {
  if (key in globalThis) continue;
  try { (globalThis as any)[key] = (w as any)[key]; } catch { /* ignore */ }
}
const _origDispatch = w.EventTarget.prototype.dispatchEvent;
w.EventTarget.prototype.dispatchEvent = function (evt: Event) {
  try { return _origDispatch.call(this, evt); } catch { return true; }
};

// --- Mock the feed/status fetches (SWR) ---
(globalThis as any).fetch = async (url: string | URL, _init?: unknown) => {
  const u = String(url);
  if (u.includes("/api/feed")) {
    return { ok: true, json: async () => ({ items: [], fetchedAt: 0 }) };
  }
  if (u.includes("/api/status")) {
    return {
      ok: true,
      json: async () => ({ providers: [] }),
    };
  }
  return { ok: false, json: async () => ({}) };
};

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement | null {
  const buttons = Array.from(container.querySelectorAll("button"));
  return buttons.find((b) => (b.textContent ?? "").includes(text)) as HTMLButtonElement | null;
}
function hasText(container: HTMLElement, text: string): boolean {
  return (container.textContent ?? "").includes(text);
}

async function main() {
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { setHydrated } = await import("@/lib/hydration");
  const { OmnvidProvider } = await import("@/hooks/use-omnvid-state");
  const { CategoryBrowseView } = await import("@/components/omnvid/category-browse");

  setHydrated(true);

  const stubProps = {
    onOpenAi: () => {},
    onOpenPlatform: () => {},
    globalPopular: false,
    setGlobalPopular: () => {},
  };

  async function render(seedCategory?: string) {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    if (seedCategory) {
      window.localStorage.setItem("omnvid.activeCategory", seedCategory);
    } else {
      window.localStorage.removeItem("omnvid.activeCategory");
    }
    await act(async () => {
      root.render(
        <OmnvidProvider>
          <CategoryBrowseView {...stubProps} />
        </OmnvidProvider>,
      );
    });
    // Let the provider's hydration effect run (loads seeded category).
    await act(async () => {});
    return { container, root };
  }

  let failures = 0;
  const check = (label: string, ok: boolean, extra = "") => {
    console.log(`${ok ? "PASS" : "FAIL"} [${label}]${extra ? ` — ${extra}` : ""}`);
    if (!ok) failures++;
  };

  // 1. Default ("all") — no subcategory slider should appear.
  {
    const { container, root } = await render();
    check("all: no subcategory slider", !hasText(container, "Subcategories"));
    check("all: no related-terms slider", !hasText(container, "Related terms"));
    await act(async () => root.unmount());
    container.remove();
  }

  // 2. Category selected — subcategory slider appears, no related terms yet.
  let subContainer: HTMLElement | null = null;
  {
    const { container, root } = await render("education-learning");
    subContainer = container;
    check("category: subcategory slider appears", hasText(container, "Subcategories"));
    check("category: no related-terms slider yet", !hasText(container, "Related terms"));
    // 3. Click a subcategory — related-terms slider appears.
    const subButton = findButtonByText(container, "School Education");
    check("category: subcategory chip present", Boolean(subButton));
    // Heading and options are on the SAME row (flex row, not stacked column):
    // the "Subcategories" label and its options nav share a row container.
    const subLabel = Array.from(container.querySelectorAll("span")).find(
      (sp) => (sp.textContent ?? "").trim() === "Subcategories",
    );
    const subNav = container.querySelector('nav[aria-label="Subcategories"]');
    const subRow = subLabel?.parentElement;
    const subRowOk =
      Boolean(subRow && subNav && subLabel) &&
      subRow === subNav?.parentElement &&
      Boolean(subRow?.className.includes("items-center")) &&
      !subRow?.className.includes("flex-col");
    check("subcategory: heading beside options (single row, not stacked)", subRowOk);
    // The section is highlighted: tinted band + primary left accent bar.
    check(
      "subcategory: section highlighted",
      Boolean(subRow?.className.includes("bg-accent")) &&
        Boolean(subRow?.className.includes("border-l-primary")),
    );
    if (subButton) {
      await act(async () => {
        subButton.click();
      });
      await act(async () => {});
      check(
        "subcategory: related-terms slider appears",
        hasText(container, "Related terms"),
      );
      check(
        "subcategory: a related term is shown",
        hasText(container, "Primary Education"),
      );
    }
    await act(async () => root.unmount());
    container.remove();
    subContainer = null;
  }

  if (failures === 0) {
    console.log("\nAll cascading-slider checks passed — no crash, conditional appearance correct.");
    process.exit(0);
  } else {
    console.log(`\n${failures} cascading-slider check(s) FAILED.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Unexpected harness error:", err);
  process.exit(2);
});
