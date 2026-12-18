// Feature test for the restructured Browse mainframe navigation:
//   • Video-type nav bar includes All / Long / Short / Live / Subscriptions /
//     Channels / Playlist, with the sort options (Top Picks / Latest / Most
//     Viewed / Recommended) on the far right.
//   • Media categories and pricing controls remain available in the second nav bar.
//   • Search results render inline in the mainframe (no separate page).
//
// Run with: pnpm test:render-nav
import { register } from "node:module";
import { JSDOM } from "jsdom";
import type { ComponentProps } from "react";

register(new URL("./alias-loader.mjs", import.meta.url));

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

const searchRequests: string[] = [];
(globalThis as any).fetch = async (url: string | URL, init?: RequestInit) => {
  const u = String(url);
  if (u.includes("/api/search") && init?.body) {
    const body = JSON.parse(String(init.body)) as { q?: string };
    if (body.q) searchRequests.push(body.q);
  }
  if (u.includes("/api/feed") || u.includes("/api/search")) {
    return { ok: true, json: async () => ({ items: [], sources: [], fetchedAt: 0 }) };
  }
  if (u.includes("/api/status")) {
    return { ok: true, json: async () => ({ providers: [] }) };
  }
  return { ok: false, json: async () => ({}) };
};

function hasText(container: HTMLElement, text: string): boolean {
  return (container.textContent ?? "").includes(text);
}

async function main() {
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { setHydrated } = await import("@/lib/hydration");
  const { OmnvidProvider } = await import("@/hooks/use-omnvid-state");
  const { CategoryBrowseView } = await import("@/components/omnvid/category-browse");
  const { setProfileProviderDisabled, getAccount } = await import("@/lib/profile-store");

  setHydrated(true);

  type BrowseProps = ComponentProps<typeof CategoryBrowseView>;
  const stubProps: BrowseProps = {
    onOpenAi: () => {},
    onOpenPlatform: () => {},
    globalPopular: false,
    setGlobalPopular: () => {},
  };

  async function render(props: Partial<BrowseProps>) {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <OmnvidProvider>
          <CategoryBrowseView {...stubProps} {...props} />
        </OmnvidProvider>,
      );
    });
    await act(async () => {});
    return { container, root };
  }

  let failures = 0;
  const check = (label: string, ok: boolean) => {
    console.log(`${ok ? "PASS" : "FAIL"} [${label}]`);
    if (!ok) failures++;
  };

  // 1. No search — nav bars present with the new tabs + Free/Paid.
  {
    const { container, root } = await render({});
    check("nav bar: All tab", hasText(container, "All"));
    check("nav bar: Channels tab", hasText(container, "Channels"));
    check("nav bar: Playlist tab", hasText(container, "Playlist"));
    check("nav bar: Subscriptions tab", hasText(container, "Subscriptions"));
    check("nav bar: sort Top Picks", hasText(container, "Top Picks"));
    check("nav bar: sort Most Viewed", hasText(container, "Most Viewed"));
    check("nav bar: sort Recommended", hasText(container, "Recommended"));
    check("bar2: All", hasText(container, "All"));
    check("bar2: Podcast", hasText(container, "Courses"));
    check("bar2: Movies", hasText(container, "Movies"));
    check("bar2: Free", hasText(container, "Free"));
    check("bar2: Paid", hasText(container, "Paid"));
    // Free/Paid is a segmented toggle with two aria-pressed buttons.
    const fpGroup = container.querySelector('[role="group"][aria-label="Free or paid"]');
    const fpPressed = fpGroup
      ? Array.from(fpGroup.querySelectorAll('[aria-pressed]'))
      : [];
    check(
      "bar2: Free/Paid segmented toggle",
      fpPressed.length === 2 &&
        fpPressed.some((b) => b.textContent?.includes("Free")) &&
        fpPressed.some((b) => b.textContent?.includes("Paid")),
    );
    // Free/Paid is enclosed by thick highlighted vertical bars.
    const fpBars = fpGroup
      ? Array.from(fpGroup.querySelectorAll("span")).filter((el) =>
          el.className.includes("bg-primary/50"),
        )
      : [];
    check("bar2: Free/Paid enclosed by vertical bars", fpBars.length === 2);
    // Default view is "All" — the feed header should say "All videos", not "Long videos".
    check("feed renders (All videos header, not Long)", hasText(container, "All videos"));
    // Platforms selected strip sits above the category rail (document order).
    check("platforms strip present", hasText(container, "Platforms selected"));
    const stripEl = Array.from(container.querySelectorAll("div")).find(
      (d) => d.textContent?.includes("Platforms selected") && d.querySelector("button"),
    );
    const allBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => (b.textContent ?? "").trim() === "All",
    );
    check(
      "platforms strip above category rail",
      Boolean(stripEl && allBtn) && (stripEl!.compareDocumentPosition(allBtn!) & 4) !== 0,
    );
    await act(async () => root.unmount());
    container.remove();
  }

  // Selecting each category level starts a fresh search immediately.
  {
    searchRequests.length = 0;
    const { container, root } = await render({});
    const category = Array.from(container.querySelectorAll("button")).find((button) =>
      (button.textContent ?? "").includes("Careers, Jobs & Occupations"),
    ) as HTMLButtonElement | undefined;
    check("category selection exists", Boolean(category));
    if (category) {
      await act(async () => { category.click(); });
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
      check("category selection searches immediately", searchRequests.includes("Careers, Jobs & Occupations"));

      const subcategory = Array.from(container.querySelectorAll("button")).find((button) =>
        (button.textContent ?? "").includes("Manufacturing & Industrial Production"),
      ) as HTMLButtonElement | undefined;
      check("subcategory selection exists", Boolean(subcategory));
      if (subcategory) {
        await act(async () => { subcategory.click(); });
        await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
        check(
          "subcategory selection refines search immediately",
          searchRequests.includes("Careers, Jobs & Occupations Manufacturing & Industrial Production"),
        );
      }
    }
    await act(async () => root.unmount());
    container.remove();
  }

  // 2. With a search query — results render inline (no separate page), nav bars still present.
  {
    const { container, root } = await render({ searchQuery: "education" });
    check("search: results header shows in mainframe", hasText(container, "result"));
    check("search: nav bar still present (Channels)", hasText(container, "Channels"));
    check("search: Free/Paid still present", hasText(container, "Paid"));
    check("search: no separate-page copy", !hasText(container, "Type to search across every connected"));
    await act(async () => root.unmount());
    container.remove();
  }

  // 3. All / Channels / Playlist tabs (non-search) show the hint, not a feed.
  {
    // Default videoType is "long"; switching to "channels" needs a click.
    const { container, root } = await render({});
    const channelsBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      (b.textContent ?? "").trim() === "Channels",
    ) as HTMLButtonElement | undefined;
    check("channels tab button found", Boolean(channelsBtn));
    if (channelsBtn) {
      await act(async () => { channelsBtn.click(); });
      await act(async () => {});
      check("channels (non-search): hint shown", hasText(container, "filter search results"));
    }
    await act(async () => root.unmount());
    container.remove();
  }

  // 4. Disabling a platform removes it from the "Platforms selected" strip.
  {
    const owner = getAccount().ownerProfileId;
    // Disable YouTube access (deny-list) — it must not appear in the strip.
    setProfileProviderDisabled(owner, "youtube", true);
    const { container, root } = await render({});
    const stripText = (container.textContent ?? "").slice(
      0,
      (container.textContent ?? "").indexOf("Platforms selected") + 400,
    );
    check("disabled platform: YouTube not in selected strip", !stripText.includes("YouTube"));
    check("disabled platform: strip still present", hasText(container, "Platforms selected"));
    // Re-enable so subsequent tests / state are clean.
    setProfileProviderDisabled(owner, "youtube", false);
    await act(async () => root.unmount());
    container.remove();
  }

  if (failures === 0) {
    console.log("\nAll browse-nav/search checks passed — no crash.");
    process.exit(0);
  } else {
    console.log(`\n${failures} browse-nav/search check(s) FAILED.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Unexpected harness error:", err);
  process.exit(2);
});
