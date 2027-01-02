import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import { chromium as playwright } from "playwright-core";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const browser = await playwright.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true,
});

const assertInsideViewport = (rect, viewport, label) => {
  assert.ok(rect, `${label} should have a rendered bounding box`);
  assert.ok(rect.x >= 0 && rect.y >= 0, `${label} should not start outside the viewport`);
  assert.ok(rect.x + rect.width <= viewport.width, `${label} should not overflow the right edge`);
  assert.ok(rect.y + rect.height <= viewport.height, `${label} should not overflow the bottom edge`);
};

const drag = async (page, handle, deltaX, deltaY) => {
  const rect = await handle.boundingBox();
  assert.ok(rect, "Drag handle should be visible");
  const startX = rect.x + rect.width / 2;
  const startY = rect.y + rect.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + deltaX, startY + deltaY, { steps: 8 });
  await page.mouse.up();
};

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  page.setDefaultTimeout(15_000);
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });

  // The on-screen keyboard must be portalled out of the sticky header's stacking context.
  const keyboardTrigger = page.locator('header button[aria-controls="omnivid-virtual-keyboard"]');
  await keyboardTrigger.waitFor({ state: "visible", timeout: 60_000 });
  await keyboardTrigger.click();
  const keyboard = page.locator("#omnivid-virtual-keyboard");
  await keyboard.waitFor({ state: "visible" });
  console.log("Keyboard opened and portalled.");
  assert.equal(await keyboard.evaluate((node) => node.parentElement === document.body), true,
    "Virtual keyboard should be portalled directly under document.body");
  assert.equal(await keyboard.evaluate((node) => Number(getComputedStyle(node).zIndex) >= 10000), true,
    "Virtual keyboard should stack above navigation bars and ordinary popups");

  const keyboardRect = await keyboard.boundingBox();
  const viewport = page.viewportSize();
  assertInsideViewport(keyboardRect, viewport, "Virtual keyboard");
  const keyboardCenter = {
    x: keyboardRect.x + keyboardRect.width / 2,
    y: keyboardRect.y + keyboardRect.height / 2,
  };
  const keyboardIsTopmost = await page.evaluate(({ x, y }) => {
    const panel = document.querySelector("#omnivid-virtual-keyboard");
    return Boolean(panel?.contains(document.elementFromPoint(x, y)));
  }, keyboardCenter);
  assert.equal(keyboardIsTopmost, true,
    "Virtual keyboard should be the topmost hit target over the navigation area");

  await page.getByRole("button", { name: "Insert q" }).click();
  assert.match(await page.locator('header textarea[aria-label="Search videos"]').inputValue(), /q/,
    "Virtual keyboard keys should insert text into the search field");

  const keyboardHeader = keyboard.locator(":scope > div").first();
  const keyboardBeforeDrag = await keyboard.boundingBox();
  const keyboardHeaderRect = await keyboardHeader.boundingBox();
  const keyboardHeaderX = keyboardHeaderRect.x + keyboardHeaderRect.width / 2;
  const keyboardHeaderY = keyboardHeaderRect.y + keyboardHeaderRect.height / 2;
  await page.mouse.move(keyboardHeaderX, keyboardHeaderY);
  await page.mouse.down();
  await page.waitForTimeout(100);
  const keyboardAfterPress = await keyboard.boundingBox();
  assert.ok(Math.abs(keyboardAfterPress.x - keyboardBeforeDrag.x) < 1 && Math.abs(keyboardAfterPress.y - keyboardBeforeDrag.y) < 1,
    "Pressing the keyboard drag header without moving must not reposition the keyboard");
  await page.mouse.up();
  await drag(page, keyboardHeader, -90, 65);
  const keyboardAfterDrag = await keyboard.boundingBox();
  assert.ok(keyboardAfterDrag.x < keyboardBeforeDrag.x - 30,
    "Virtual keyboard should follow horizontal pointer movement");
  assert.ok(keyboardAfterDrag.y > keyboardBeforeDrag.y + 20,
    "Virtual keyboard should follow vertical pointer movement");
  await drag(page, keyboardHeader, 2000, 2000);
  assertInsideViewport(await keyboard.boundingBox(), viewport, "Dragged virtual keyboard");
  console.log("Keyboard drag and viewport clamping passed.");
  await keyboardTrigger.click();
  await keyboard.waitFor({ state: "hidden" });

  // Exercise a Radix dropdown as well as the dialog overlay.
  await page.getByRole("button", { name: "Choose search mode" }).click();
  const searchMenu = page.getByRole("menu");
  await searchMenu.waitFor({ state: "visible" });
  const menuRect = await searchMenu.boundingBox();
  assertInsideViewport(menuRect, viewport, "Search mode menu");
  const menuCenter = { x: menuRect.x + menuRect.width / 2, y: menuRect.y + menuRect.height / 2 };
  const menuIsTopmost = await page.evaluate(({ x, y }) => {
    const menu = document.querySelector('[role="menu"]');
    return Boolean(menu?.contains(document.elementFromPoint(x, y)));
  }, menuCenter);
  assert.equal(menuIsTopmost, true,
    "Search mode menu should not be covered by the sticky navigation");
  await page.keyboard.press("Escape");
  await searchMenu.waitFor({ state: "hidden" });
  console.log("Dropdown positioning passed.");

  // Test the shared Dialog primitive in a fresh page so prior keyboard dragging
  // cannot leave the document at a different scroll position.
  const dialogPage = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  dialogPage.setDefaultTimeout(15_000);
  await dialogPage.goto(`${baseUrl}/popup-test`, { waitUntil: "domcontentloaded" });
  await dialogPage.evaluate(() => window.scrollTo(0, 0));
  const assertPopupVisible = async (locator, label, checkHitTarget = true) => {
    await locator.waitFor({ state: "visible" });
    const rect = await locator.boundingBox();
    assertInsideViewport(rect, dialogPage.viewportSize(), label);
    if (checkHitTarget) {
      const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      const isTopmost = await locator.evaluate((node, point) => {
        const top = document.elementFromPoint(point.x, point.y);
        return Boolean(top && (node === top || node.contains(top)));
      }, center);
      assert.equal(isTopmost, true, `${label} should remain above surrounding navigation and content`);
    }
  };

  await dialogPage.getByRole("button", { name: "Open popover test" }).click();
  const popover = dialogPage.locator('[data-slot="popover-content"]');
  await assertPopupVisible(popover, "Popover");
  await dialogPage.keyboard.press("Escape");
  await popover.waitFor({ state: "hidden" });

  await dialogPage.getByRole("combobox", { name: "Open select test" }).click();
  const select = dialogPage.locator('[data-slot="select-content"]');
  await assertPopupVisible(select, "Select menu");
  await dialogPage.getByRole("option", { name: "Beta option" }).click();
  assert.equal(await dialogPage.getByRole("combobox", { name: "Open select test" }).innerText(), "Beta option",
    "Select option should update the trigger value");

  const tooltipTrigger = dialogPage.getByRole("button", { name: "Hover tooltip test" });
  await tooltipTrigger.hover();
  const tooltip = dialogPage.locator('[data-slot="tooltip-content"]');
  await assertPopupVisible(tooltip, "Tooltip", false);

  const hoverCardTrigger = dialogPage.getByRole("button", { name: "Hover card test" });
  await hoverCardTrigger.hover();
  const hoverCard = dialogPage.locator('[data-slot="hover-card-content"]');
  await assertPopupVisible(hoverCard, "Hover card");

  await dialogPage.locator("#context-menu-test-trigger").click({ button: "right" });
  const contextMenu = dialogPage.locator('[data-slot="context-menu-content"]');
  await assertPopupVisible(contextMenu, "Context menu");
  await dialogPage.keyboard.press("Escape");
  await contextMenu.waitFor({ state: "hidden" });

  await dialogPage.getByRole("button", { name: "Open sheet test" }).click();
  await dialogPage.waitForFunction(() => {
    const panel = document.querySelector('[data-slot="sheet-content"]');
    return Boolean(panel && Math.abs(panel.getBoundingClientRect().right - window.innerWidth) < 1);
  }, null, { timeout: 3000 }); // wait until the sheet has completed its slide-in transition
  const sheet = dialogPage.locator('[data-slot="sheet-content"]');
  console.log("Sheet geometry:", await sheet.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      rect: node.getBoundingClientRect().toJSON(),
      viewport: { width: innerWidth, height: innerHeight },
      style: { position: style.position, left: style.left, right: style.right, width: style.width, maxWidth: style.maxWidth, transform: style.transform },
    };
  }));
  await assertPopupVisible(sheet, "Sheet");
  await dialogPage.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });

  await dialogPage.getByRole("button", { name: "Open alert dialog test" }).click();
  const alertDialog = dialogPage.locator('[data-slot="alert-dialog-content"]');
  await assertPopupVisible(alertDialog, "Alert dialog");
  await dialogPage.getByRole("button", { name: "Cancel" }).click();
  await alertDialog.waitFor({ state: "hidden" });
  console.log("Popover, select, tooltip, hover card, context menu, sheet and alert dialog checks passed.");

  await dialogPage.getByRole("button", { name: "Open drag test dialog" }).click();
  const dialog = dialogPage.locator('[data-slot="dialog-content"]');
  await dialog.waitFor({ state: "visible" });
  await dialogPage.waitForTimeout(500);
  const geometry = await dialog.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      rect: node.getBoundingClientRect().toJSON(),
      viewport: { width: innerWidth, height: innerHeight, scrollX, scrollY },
      style: { position: style.position, left: style.left, top: style.top, transform: style.transform, translate: style.translate },
    };
  });
  console.log("Dialog initial geometry:", geometry);
  const dragHandle = dialog.locator('[data-popup-drag-handle="true"]');
  const dialogBefore = await dialog.boundingBox();

  // Hovering or pressing the drag affordance without moving must never re-anchor
  // the dialog. This catches the first-interaction jump reported by the user.
  await dragHandle.hover();
  await dialogPage.waitForTimeout(250);
  const dialogAfterHover = await dialog.boundingBox();
  assert.ok(Math.abs(dialogAfterHover.x - dialogBefore.x) < 1 && Math.abs(dialogAfterHover.y - dialogBefore.y) < 1,
    "Hovering the drag handle must not move the dialog");
  const handleRect = await dragHandle.boundingBox();
  const handleX = handleRect.x + handleRect.width / 2;
  const handleY = handleRect.y + handleRect.height / 2;
  await dialogPage.mouse.move(handleX, handleY);
  await dialogPage.mouse.down();
  await dialogPage.waitForTimeout(100);
  const dialogAfterPress = await dialog.boundingBox();
  assert.ok(Math.abs(dialogAfterPress.x - dialogBefore.x) < 1 && Math.abs(dialogAfterPress.y - dialogBefore.y) < 1,
    "Pointer-down without movement must not re-anchor or jump the dialog");
  await dialogPage.mouse.up();
  const dialogAfterRelease = await dialog.boundingBox();
  assert.ok(Math.abs(dialogAfterRelease.x - dialogBefore.x) < 1 && Math.abs(dialogAfterRelease.y - dialogBefore.y) < 1,
    "A click without dragging must leave the dialog in its original position");

  await drag(dialogPage, dragHandle, 100, 75);
  const dialogAfter = await dialog.boundingBox();
  console.log("Dialog first drag bounds:", { before: dialogBefore, after: dialogAfter });
  assert.ok(dialogAfter.x > dialogBefore.x + 35,
    "Dialog should follow horizontal pointer movement");
  assert.ok(dialogAfter.y > dialogBefore.y + 25,
    "Dialog should follow vertical pointer movement without drifting");

  await drag(dialogPage, dragHandle, 100, 70);
  const dialogAfterSecondDrag = await dialog.boundingBox();
  assert.ok(dialogAfterSecondDrag.x > dialogAfter.x + 25,
    "Repeated dialog drags should continue from the current position");
  assert.ok(dialogAfterSecondDrag.y > dialogAfter.y + 20,
    "Repeated dialog drags should preserve the pointer's vertical delta");

  await drag(dialogPage, dragHandle, 2000, 2000);
  assertInsideViewport(await dialog.boundingBox(), dialogPage.viewportSize(), "Dragged dialog at viewport edge");
  await dialogPage.close();
  console.log("Dialog drag, repeated drag and edge clamping passed.");

  console.log("Popup browser checks passed: keyboard portal/stacking/input/drag, dropdown visibility, dialog drag/repeated drag/viewport clamp.");
} finally {
  await browser.close();
}
