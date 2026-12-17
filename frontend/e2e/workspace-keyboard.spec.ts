import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("two F6 presses reach the editable canvas and Shift-F6 returns to the outline", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Keyboard workspace");
  const outline = page.getByRole("complementary", { name: "Outline" });
  const file = page.getByRole("button", { name: "File", exact: true });
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" })).toBeVisible();
  await file.focus();
  await page.keyboard.press("F6");
  await expect(outline.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("F6");
  // The host active element is the iframe even when Chromium has focused
  // the document inside it and does not match the iframe against :focus.
  await expect.poll(() => page.evaluate(() =>
    document.activeElement?.matches("iframe.canvas, .canvas-input-plane"),
  )).toBe(true);
  await page.keyboard.press("Shift+F6");
  await expect(outline.locator(":focus")).toHaveCount(1);
});

test("ribbon commands have one tab stop and move by arrows at wide and narrow widths", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/");
  await createProject(page, "Keyboard ribbon");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const insert = ribbon.getByRole("tab", { name: "Components", exact: true });
  await insert.click();
  const panel = page.getByRole("tabpanel", { name: "Components", exact: true });
  const command = panel.locator(".ribbon-groups .cmd:enabled, .ribbon-groups .ribbon-group-trigger:enabled");
  const tabStopCount = () => command.evaluateAll(nodes => nodes.filter(node => (node as HTMLButtonElement).tabIndex === 0).length);
  await expect.poll(() => command.count()).toBeGreaterThan(2);
  await expect.poll(tabStopCount).toBe(1);
  await command.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(command.nth(1)).toBeFocused();
  await page.keyboard.press("End");
  await expect(command.last()).toBeFocused();
  await page.keyboard.press("Home");
  await expect(command.first()).toBeFocused();

  await page.setViewportSize({ width: 420, height: 900 });
  // Narrow layouts can retain one or more full commands, depending on
  // measured font widths. Target a collapsed group, not the first command.
  const trigger = panel.locator(".ribbon-group-trigger").first();
  await expect(trigger).toBeVisible();
  await expect.poll(tabStopCount).toBe(1);
  await trigger.focus();
  await page.keyboard.press("Enter");
  const popup = panel.locator(".ribbon-group-popup");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(popup).toBeVisible();
  await expect(popup.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("one outline row is tabbable, arrows move focus and Enter opens the page", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Keyboard outline");
  const outline = page.getByRole("complementary", { name: "Outline" });
  const rows = outline.locator("button.outline-page, button[data-outline-path]");
  const tabbable = () => rows.evaluateAll(nodes => nodes.filter(node => (node as HTMLButtonElement).tabIndex === 0).length);
  const home = outline.getByRole("button", { name: "Home", exact: true });
  const about = outline.getByRole("button", { name: "About", exact: true });
  await expect.poll(tabbable).toBe(1);
  await home.focus();
  await page.keyboard.press("ArrowDown");
  await expect(about).toBeFocused();
  await expect(home).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Enter");
  await expect(about).toHaveAttribute("aria-current", "page");
  await expect(about).toBeFocused();
  await expect.poll(tabbable).toBe(1);
  await page.keyboard.press("End");
  await expect(rows.last()).toBeFocused();
  await page.keyboard.press("Home");
  await expect(home).toBeFocused();
});

test("a bare Alt reveals tab letters, and a key tip opens the named tab", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Ribbon letters");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const file = page.getByRole("button", { name: "File", exact: true });
  const insert = ribbon.getByRole("tab", { name: "Components", exact: true });
  const keyTip = insert.locator("[data-ribbon-keytip]");
  await file.focus();
  await expect(keyTip).toHaveCount(0);
  await page.keyboard.press("Alt");
  await expect(keyTip).toBeVisible();
  const key = await keyTip.textContent();
  expect(key).toBe("I"); // The former Insert tab keeps its established key tip.
  await page.keyboard.press(key!.toLowerCase());
  await expect(insert).toHaveAttribute("aria-selected", "true");
  await expect(insert).toBeFocused();
  await expect(keyTip).toHaveCount(0);
});

test("resizes Pages and Structure by pointer or keyboard without editing the project", async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 850 });
  await page.goto("/");
  await createProject(page, "Resizable outline");
  const outline = page.getByRole("complementary", { name: "Outline" });
  const upper = outline.locator(".editor-outline-pages");
  const lower = outline.locator(".editor-page-structure");
  const splitter = outline.getByRole("separator", { name: "Resize Pages and Structure" });
  await expect(splitter).toBeVisible();
  const before = (await upper.boundingBox())!.height;
  const beforeLower = (await lower.boundingBox())!.height;
  let at = (await splitter.boundingBox())!;
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width / 2, at.y + 90, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await upper.boundingBox())!.height).toBeGreaterThan(before + 25);
  await expect.poll(async () => (await lower.boundingBox())!.height).toBeLessThan(beforeLower - 25);
  const grown = (await upper.boundingBox())!.height;
  at = (await splitter.boundingBox())!;
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width / 2, at.y - 70, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await upper.boundingBox())!.height).toBeLessThan(grown - 25);
  // Enter via keyboard focus so the explanation is discoverable without hover.
  await page.mouse.move(4, 4);
  await outline.getByRole("button", { name: "Home", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(splitter).toBeFocused();
  await expect(outline.getByRole("tooltip", { name: /drag up or down/i })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(outline.getByRole("tooltip", { name: /drag up or down/i })).toBeHidden();
  await page.keyboard.press("End");
  await expect(splitter).toHaveAttribute("aria-valuenow", "65");
  await page.keyboard.press("Home");
  await expect(splitter).toHaveAttribute("aria-valuenow", "24");
  await page.keyboard.press("ArrowDown");
  await expect(splitter).toHaveAttribute("aria-valuenow", "27");
  await expect(outline.getByRole("button", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
  await page.reload();
  await expect(outline.getByRole("separator", { name: "Resize Pages and Structure" })).toHaveAttribute("aria-valuenow", "27");
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" })).toBeVisible();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  await page.setViewportSize({ width: 1000, height: 600 });
  const french = page.locator("aside.pages").getByRole("separator", { name: "Redimensionner Pages et Structure" });
  await expect(french).toBeVisible();
  await french.focus();
  await french.press("ArrowDown");
  await expect(french).toHaveAttribute("aria-valuenow", "30");
  await expect(french).toHaveAccessibleDescription(/Faites glisser/);
  await expect(page.locator(".editor-page-structure")).toBeVisible();
});

test("keeps unselected Structure rows compact and reveals details on focus", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto("/");
  await createProject(page, "Compact structure");
  const structure = page.locator(".editor-page-structure");
  const card = structure.locator(".outline-row-card:has(.outline-node-meta)").first();
  const row = card.locator("button.row");
  const detail = card.locator(".outline-node-meta");
  await expect(row).toBeVisible();
  const label = await row.getAttribute("aria-label");
  expect(label?.trim().length).toBeGreaterThan(0);
  await expect(row).toHaveAccessibleDescription(/element|row|column|cell|grid|section|stack|×/i);
  const height = async () => (await detail.boundingBox())?.height ?? 0;
  await expect.poll(height,{timeout:2000}).toBeLessThanOrEqual(1);
  const compact = (await card.boundingBox())!.height;
  await row.focus();
  await expect(row).toBeFocused();
  await expect.poll(height).toBeGreaterThan(10);
  await expect.poll(async () => (await card.boundingBox())!.height).toBeGreaterThan(compact + 6);
  await structure.getByRole("searchbox").focus();
  await expect.poll(height).toBeLessThanOrEqual(1);
  await row.click();
  await expect(row).toHaveAttribute("aria-current", "true");
  await structure.getByRole("searchbox").focus();
  await expect.poll(height).toBeGreaterThan(10);
});

test("offers quiet Structure help without changing the selected page", async ({ page }) => {
  await page.setViewportSize({ width: 1120, height: 720 });
  await page.goto("/");
  await createProject(page, "Structure help");
  const outline = page.getByRole("complementary", { name: "Outline" });
  const current = outline.getByRole("button", { name: "Home", exact: true });
  const help = outline.getByRole("button", { name: "Structure help", exact: true });
  await expect(help).toBeVisible({ timeout: 2000 });
  await expect(help).toHaveAttribute("aria-expanded", "false");
  await expect(outline.getByText(/outermost container/i)).toBeHidden();
  await help.focus();
  await page.keyboard.press("Enter");
  await expect(help).toHaveAttribute("aria-expanded", "true");
  await expect(outline.getByText(/outermost container/i)).toBeVisible();
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(help).toBeFocused();
  await expect(help).toHaveAttribute("aria-expanded", "false");
  await help.click();
  await expect(help).toHaveAttribute("aria-expanded", "true");
  await help.click();
  await expect(help).toHaveAttribute("aria-expanded", "false");
  await expect(current).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  const french = page.locator("aside.pages").getByRole("button", { name: "Aide sur la structure", exact: true });
  await french.focus();
  await page.keyboard.press("Enter");
  await expect(french).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".outline-help-note")).toContainText(/conteneur extérieur.*Pleine largeur/i);
  await page.keyboard.press("Escape");
  await expect(french).toBeFocused();
  await expect(french).toHaveAttribute("aria-expanded", "false");
});

test("dismisses pointer-only splitter help without stealing focus", async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 760 });
  await page.goto("/");
  await createProject(page, "Hover proof");
  const outline = page.getByRole("complementary", { name: "Outline" });
  const home = outline.getByRole("button", { name: "Home", exact: true });
  const split = outline.getByRole("separator", { name: "Resize Pages and Structure" });
  const tip = outline.getByRole("tooltip", { name: /drag up or down/i });
  await home.focus();
  await split.hover();
  await expect(tip).toBeVisible();
  await expect(home).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden({timeout:1500});
  await expect(home).toBeFocused();
  await expect(split).toHaveAttribute("aria-controls", "studio-outline-pages-panel");
  await expect(page.locator("#studio-outline-pages-panel")).toBeVisible();
  await page.mouse.move(3, 3);
  await split.hover();
  await expect(tip).toBeVisible();
});
