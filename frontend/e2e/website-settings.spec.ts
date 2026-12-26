import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aIT0AAAAASUVORK5CYII=", "base64");

test("website settings panes keep one dialog size and deep links focus compact asset fields", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Tabbed website settings");
  const dialog = page.getByRole("dialog", { name: "Website settings", exact: true });
  await page.locator('[data-command="favicon"]').click();
  const tabs = dialog.getByRole("tablist", { name: "Website settings" });
  await expect(tabs.getByRole("tab")).toHaveText(["Site title", "Language", "Branding", "Search and sharing", "Storefront", "Code"]);
  const branding = tabs.getByRole("tab", { name: "Branding", exact: true });
  await expect(branding).toHaveAttribute("aria-selected", "true");
  await expect(dialog.getByLabel("Site icon (favicon)")).toBeFocused();
  await expect(dialog.locator("#site-language")).not.toBeVisible();
  const original = await dialog.boundingBox();
  const uploads = dialog.getByRole("tabpanel", { name: "Branding" }).getByRole("button", { name: "Upload…", exact: true });
  await expect(uploads).toHaveCount(2);
  const first = await uploads.first().boundingBox();
  const select = await dialog.getByLabel("Site icon (favicon)").boundingBox();
  expect(first!.width).toBeLessThan(select!.width * 0.65);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), uploads.first().click()]);
  await chooser.setFiles({ name: "settings-favicon.png", mimeType: "image/png", buffer: png });
  await expect(dialog.getByLabel("Site icon (favicon)")).toHaveValue("settings-favicon.png");
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  await branding.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Search and sharing" })).toBeFocused();
  await expect(dialog.getByLabel("Public website address")).toBeVisible();
  await dialog.getByLabel("Public website address").fill("https://example.test/");
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  expect(await dialog.boundingBox()).toEqual(original);
  await tabs.getByRole("tab", { name: "Storefront", exact: true }).click();
  const catalog = dialog.getByLabel("Shop catalog layout", { exact: true });
  const product = dialog.getByLabel("Product page layout", { exact: true });
  expect((await catalog.boundingBox())!.y).toBe((await product.boundingBox())!.y);
  const storefrontCopy = dialog.getByText(/Choose a template for each store view/);
  await expect(storefrontCopy).toBeHidden();
  const storefrontHelp = dialog.getByRole("button", { name: "Storefront layout help", exact: true });
  await storefrontHelp.press("Enter");
  await expect(storefrontCopy).toBeVisible();
  await storefrontHelp.press("Escape");
  await expect(storefrontCopy).toBeHidden();
  const fieldsHelp = dialog.getByRole("button", { name: "Product fields help", exact: true });
  await fieldsHelp.click();
  await expect(dialog.getByText(/These fields appear in this order/)).toBeVisible();
  await fieldsHelp.press("Escape");
  await tabs.getByRole("tab", { name: "Search and sharing" }).click();

  await page.setViewportSize({ width: 390, height: 490 });
  for (const name of ["Language", "Storefront", "Search and sharing"]) {
    const tab = tabs.getByRole("tab", { name, exact: true });
    await tab.click();
    const splitWord = await tab.locator("span").last().evaluate(el => {
      const text = el.firstChild;
      if (!text?.textContent) return false;
      return [...text.textContent.matchAll(/[^\s]+/gu)].some(word => {
        const range = document.createRange();
        range.setStart(text, word.index!);
        range.setEnd(text, word.index! + word[0].length);
        return range.getClientRects().length > 1;
      });
    });
    expect(splitWord, name + " should not break inside a word").toBe(false);
  }
  const mobile = await dialog.boundingBox();
  await tabs.getByRole("tab", { name: "Search and sharing" }).press("End");
  await expect(tabs.getByRole("tab", { name: "Code" })).toBeFocused();
  await expect(dialog.locator("#site-js")).toBeVisible();
  expect(await dialog.boundingBox()).toEqual(mobile);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('[data-command="custom-js"]').click();
  await expect(tabs.getByRole("tab", { name: "Code" })).toHaveAttribute("aria-selected", "true");
  await expect(dialog.locator("#site-js")).toBeFocused();
  await dialog.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("dialog", { name: "File" }).locator(".file-backstage-sidebar").getByRole("menuitem", { name: /^Export…/ }).click();
  const exports = page.getByRole("dialog", { name: "Export as…" });
  await exports.getByText("Compare export features", { exact: true }).click();
  const table = exports.getByRole("table");
  await expect(table.getByRole("columnheader", { name: "Drupal", exact: true })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: /^WordPress 7\.2/ })).toBeVisible();
  const search = table.getByRole("row", { name: /^Search and sharing/ });
  await expect(search).toBeVisible();
  await expect(search.getByRole("cell", { name: "Not included", exact: true })).toHaveCount(0);
  await expect(table.getByRole("row", { name: /^Storefront layouts/ })).toHaveCount(0);
  await exports.getByRole("checkbox", { name: "Only features used in this project" }).uncheck();
  // Only the shop destination carries them: static HTML, Drupal and plain WordPress do not.
  await expect(table.getByRole("row", { name: /^Storefront layouts/ }).getByRole("cell", { name: "Not included", exact: true })).not.toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 540 });
  expect(await exports.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("website scrollbar colours affect the public viewport without recolouring either editor pane", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 570 });
  await page.goto("/");
  await createProject(page, "Website scrollbar");
  const canvasRoot = page.frameLocator("iframe.canvas").locator("html");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await expect(inspector).toBeVisible();
  const chromeColours = async () => [
    await canvasRoot.evaluate(el => getComputedStyle(el).scrollbarColor),
    await inspector.evaluate(el => getComputedStyle(el).scrollbarColor),
  ];
  // Compare the same rest state, separate from transient pointer/focus chrome.
  await page.mouse.move(0, 0);
  const before = await chromeColours();
  const dialog = page.getByRole("dialog", { name: "Website settings", exact: true });
  async function openBranding() {
    await page.locator('[data-command="favicon"]').click();
    await dialog.getByRole("tab", { name: "Branding", exact: true }).click();
  }
  await openBranding();
  await dialog.getByLabel("Scrollbar thumb colour", { exact: true }).selectOption("contrast");
  await dialog.getByLabel("Scrollbar track colour", { exact: true }).selectOption("contrast");
  await expect(dialog.getByRole("status").filter({ hasText: /too little contrast/ })).toBeVisible();
  await dialog.getByLabel("Scrollbar track colour", { exact: true }).selectOption("base");
  await expect(dialog.getByText(/too little contrast/)).toHaveCount(0);
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.mouse.move(0, 0);
  await expect.poll(chromeColours).toEqual(before);
  await page.reload();
  await openBranding();
  await expect(dialog.getByLabel("Scrollbar thumb colour", { exact: true })).toHaveValue("contrast");
  await expect(dialog.getByLabel("Scrollbar track colour", { exact: true })).toHaveValue("base");
  const custom = dialog.getByRole("button", { name: "Custom colour: Scrollbar thumb colour", exact: true });
  await custom.click();
  await dialog.getByRole("textbox", { name: "Hex code" }).fill("#264463");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog.getByLabel("Scrollbar thumb colour", { exact: true })).toHaveValue("contrast");
  await expect(dialog.locator('select option[value="custom-264463"]')).toHaveCount(0);
  await custom.click();
  await dialog.getByRole("textbox", { name: "Hex code" }).fill("#264463");
  await dialog.getByRole("button", { name: "Apply colour", exact: true }).click();
  await expect(dialog.getByLabel("Scrollbar thumb colour", { exact: true })).toHaveValue("custom-264463");
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.reload();
  await openBranding();
  await expect(dialog.getByLabel("Scrollbar thumb colour", { exact: true })).toHaveValue("custom-264463");
  await expect(dialog.getByLabel("Scrollbar track colour", { exact: true })).toHaveValue("base");
  await dialog.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("dialog", { name: "File" }).locator(".file-backstage-sidebar").getByRole("menuitem", { name: /^Export…/ }).click();
  const exports = page.getByRole("dialog", { name: "Export as…" });
  await exports.getByRole("radio", { name: /^Static HTML/ }).check();
  await exports.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exports.locator("code", { hasText: "website-scrollbar-html-site-0.1.0.zip" })).toBeVisible();

  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 650, height: 340 } });
  try {
    const guest = await context.newPage();
    await guest.goto("/__e2e__/site-scrollbar/");
    const root = guest.locator("html");
    await expect(root).toHaveCSS("scrollbar-color", "rgb(38, 68, 99) rgb(255, 255, 255)");
    await expect(root).toHaveCSS("scrollbar-width", "auto");
    await expect(guest.locator("body")).toHaveCSS("scrollbar-color", "auto");
    await guest.keyboard.press("End");
    await expect.poll(() => root.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await guest.emulateMedia({ forcedColors: "active" });
    await expect(root).toHaveCSS("scrollbar-color", "auto");
    await guest.emulateMedia({ forcedColors: "none", contrast: "more" });
    await expect(root).toHaveCSS("scrollbar-color", "auto");
  } finally {
    await context.close();
  }
});

test("scrolls a crowded Inspector independently from a long editable canvas", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/");
  await createProject(page, "Independent editor scroll panes");
  const dir = new URL(page.url()).searchParams.get("studio");
  const doc = (await (await page.request.post("/call/1548551897", { data: [dir] })).json()).design;
  const home = doc.pages.find((p: { home?: boolean }) => p.home);
  home.nodes = [{ type: "group", props: { anchor: "long-section", layout: "stack" }, children:
    Array.from({ length: 28 }, (_, n) => ({ type: "paragraph", props: { text: `Editable line ${n + 1}` } })),
  }];
  expect((await (await page.request.post("/call/2022586983", { data: [dir, doc] })).json()).saved).toBe(true);
  await page.reload();

  const iframe = page.locator("iframe.canvas:not(.template-preview-frame)");
  const canvas = iframe.contentFrame().locator("html");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await page.locator(`[data-outline-path="page:${home.id}/0"]`).press("Enter");
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).press("Enter");
  await expect(inspector.locator(".inspector-style-editor")).toBeVisible();
  for (const summary of await inspector.locator("details.property-section:visible > summary").elementHandles()) {
    if (!(await summary.evaluate(el => (el.parentElement as HTMLDetailsElement).open))) await summary.click({ timeout: 2500 });
  }
  await expect.poll(() => inspector.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(100);
  await expect.poll(() => canvas.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(100);
  const outline = page.locator(".editor-page-structure .outline-scroll");
  await expect(outline).toHaveCSS("scrollbar-color", "rgb(104, 119, 137) rgb(237, 241, 245)");
  await expect(outline).toHaveCSS("scrollbar-width", "thin");
  await expect(inspector).toHaveCSS("scrollbar-width", "thin");
  await expect(canvas).not.toHaveCSS("scrollbar-width", "none");
  await expect(canvas).toHaveCSS("scrollbar-color", "rgb(104, 119, 137) rgb(237, 241, 245)");
  for (const media of [{ forcedColors: "active" }, { forcedColors: "none", contrast: "more" }] as const) {
    await page.emulateMedia(media);
    await expect(canvas).toHaveCSS("scrollbar-color", "auto");
    for (const pane of [outline, inspector]) {
      await expect(pane).toHaveCSS("scrollbar-color", "auto");
      await expect(pane).toHaveCSS("scrollbar-width", "auto");
    }
  }
  await page.emulateMedia({ contrast: "no-preference" });
  await inspector.evaluate(el => { el.scrollTop = 0; });
  await canvas.evaluate(el => { el.scrollTop = 0; });
  const top = (loc: typeof canvas) => loc.evaluate(el => el.scrollTop);
  const i = (await inspector.boundingBox())!;
  await page.mouse.move(i.x + i.width / 2, i.y + Math.min(i.height - 15, 150));
  await page.mouse.wheel(0, 270);
  await expect.poll(() => top(inspector)).toBeGreaterThan(30);
  const inspectorPosition = await top(inspector);
  expect(await top(canvas)).toBe(0);

  const f = (await iframe.boundingBox())!;
  await page.mouse.move(f.x + f.width / 2, f.y + Math.min(f.height - 15, 160));
  await page.mouse.wheel(0, 310);
  await expect.poll(() => top(canvas)).toBeGreaterThan(30);
  expect(await top(inspector)).toBe(inspectorPosition);
});

test("back-to-top presets survive reopening and a scriptless visitor can use the exported link", async ({ page, browser, baseURL }) => {
  await page.goto("/");
  await createProject(page, "Back to top appearance");
  const dialog = page.getByRole("dialog", { name: "Website settings", exact: true });
  const choose = dialog.getByLabel("Back-to-top button", { exact: true });
  const canvas = page.frameLocator("iframe.canvas").getByRole("link", { name: "Back to top", exact: true });
  const open = async () => {
    await page.locator('[data-command="favicon"]').click();
    await expect(choose).toBeVisible();
  };
  const close = async () => {
    await expect(dialog.getByText("All changes saved")).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
  };
  await open();
  await expect(choose).toHaveValue("off");
  await choose.selectOption("rounded-square");
  await close();
  await expect(canvas).toHaveCSS("border-radius", "8.8px");
  await page.reload();
  await open();
  await expect(choose).toHaveValue("rounded-square");
  await choose.selectOption("outline");
  await close();
  await expect(canvas).toHaveCSS("border-top-width", "2px");

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("dialog", { name: "File" }).locator(".file-backstage-sidebar").getByRole("menuitem", { name: /^Export…/ }).click();
  const exports = page.getByRole("dialog", { name: "Export as…" });
  await exports.getByRole("radio", { name: /^Static HTML/ }).check();
  await exports.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exports.locator("code", { hasText: "back-to-top-appearance-html-site-0.1.0.zip" })).toBeVisible();

  const ctx = await browser.newContext({ baseURL, javaScriptEnabled: false, reducedMotion: "reduce", viewport: { width: 390, height: 220 } });
  try {
    const guest = await ctx.newPage();
    await guest.goto("/__e2e__/back-to-top/");
    const root = guest.locator("html");
    const scroll = () => root.evaluate(el => el.scrollTop);
    const end = await root.evaluate(el => el.scrollHeight - el.clientHeight);
    expect(end).toBeGreaterThan(0);
    await guest.keyboard.press("End");
    await expect.poll(scroll).toBe(end);
    const link = guest.getByRole("link", { name: "Back to top", exact: true });
    await expect(link).toHaveCSS("border-top-width", "2px");
    await link.focus();
    await expect(link).toBeFocused();
    await guest.keyboard.press("Enter");
    await expect.poll(scroll).toBe(0);
  } finally {
    await ctx.close();
  }
});

test("settings dialogs list their parts beside them and end with Done", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Settled dialogs");
  const opener = page.locator('[data-command="site-settings"]');
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Website settings", exact: true });
  const tabs = dialog.getByRole("tablist", { name: "Website settings" });
  await expect(tabs).toHaveAttribute("aria-orientation", "vertical");
  const language = tabs.getByRole("tab", { name: "Language", exact: true });
  await language.click();
  await language.press("ArrowDown");
  await expect(tabs.getByRole("tab", { name: "Branding" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(language).toBeFocused();
  await expect(dialog.locator("#site-language")).toBeVisible();
  // The parts stay beside the settings, and a name beside its control.
  const box = async (at: string) => (await dialog.locator(at).boundingBox())!;
  const list = (await tabs.boundingBox())!, field = await box("#site-direction"), label = await box('label[for="site-direction"]');
  expect(list.x + list.width).toBeLessThanOrEqual(label.x);
  expect(label.x + label.width).toBeLessThanOrEqual(field.x);
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await page.setViewportSize({ width: 390, height: 700 });
  await expect(tabs).toHaveAttribute("aria-orientation", "horizontal");
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("a question reads as a question, what follows from it and two answers", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Plain question");
  await page.locator("#tab-content").click();
  await page.locator('[data-command="add-page"]').or(page.getByRole("button", { name: "Add page", exact: true })).first().click();
  const add = page.getByRole("dialog", { name: "Add page", exact: true });
  await add.getByLabel("Page title").fill("Visit");
  await add.getByLabel("Page title").press("Enter");
  await expect(add).toBeHidden();
  await page.locator("#tab-pages").click();
  await page.locator('[data-command="delete-page"]').click();
  const ask = page.getByRole("alertdialog", { name: 'Delete the page "Visit"? Menu links to it are removed too.', exact: true });
  await expect(ask.locator("strong")).toHaveText('Delete the page "Visit"?');
  await expect(ask.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(ask).toBeHidden();
  await expect(page.getByRole("complementary", { name: "Outline", exact: true }).getByRole("button", { name: "Visit", exact: true })).toBeVisible();
});

test("a picker that changes nothing until something is chosen ends with Cancel", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Honest pickers");
  await page.locator("#tab-container").click();
  await page.locator('[data-command="container-add"]').click();
  const picker = page.getByRole("dialog", { name: "Add container", exact: true });
  await expect(picker.getByText("Choose one to add it.", { exact: false })).toBeVisible();
  await expect(picker.getByText("All changes saved")).toHaveCount(0);
  await expect(picker.getByRole("button", { name: "Done", exact: true })).toHaveCount(0);
  await picker.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(picker).toBeHidden();
  await expect(page.getByRole("button", { name: /^Undo/ }).first()).toBeDisabled();
});

test("the colour list shows a sample, a name, a value and its uses in one row", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Clear palette");
  await page.locator('[data-command="site-colors"]').click();
  const dialog = page.getByRole("dialog", { name: "Site colours", exact: true });
  const row = dialog.locator(".token-list > .token-colour").first();
  await expect(row).toBeVisible();
  const boxes = await row.locator('input[type="color"], input:not([type="color"]), .precision-colour-open, .token-uses, .token-remove')
    .evaluateAll(parts => parts.map(part => { const { left, right, top, height } = part.getBoundingClientRect(); return { left, right, middle: top + height / 2 }; }));
  expect(boxes).toHaveLength(5);
  const inOrder = [...boxes].sort((a, b) => a.left - b.left);
  for (const [at, box] of inOrder.entries()) {
    expect(Math.abs(box.middle - inOrder[0].middle)).toBeLessThan(3);
    if (at) expect(box.left).toBeGreaterThanOrEqual(inOrder[at - 1].right);
  }
});
