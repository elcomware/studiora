import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("the Grid toggle shows page-aligned lines without reloading or blocking canvas editing", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Canvas Grid");

  const iframe = page.locator("iframe.canvas");
  const canvas = page.frameLocator("iframe.canvas");
  const heading = canvas.getByRole("heading", { name: "What we do" });
  await expect(heading).toBeVisible();
  await iframe.evaluate((frame: HTMLIFrameElement) => Object.assign(frame, { beforeGrid: frame.contentDocument }));

  const toggle = page.getByRole("button", { name: "Grid", exact: true });
  const grid = page.locator(".canvas-grid");
  await expect(toggle).toHaveAttribute("aria-pressed", "false", { timeout: 4000 });
  await expect(grid).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(grid).toBeVisible();
  await expect(grid).toHaveCSS("background-image", /linear-gradient/);
  await expect(grid).toHaveCSS("pointer-events", "none");
  const step = () => grid.evaluate((el) => parseFloat(getComputedStyle(el).backgroundSize));
  expect(await step()).toBeCloseTo(24 * Number(await iframe.getAttribute("data-scale")), 1);

  const guides = page.locator('[data-command="toggle-guides"]');
  await guides.click();
  await expect(grid).toBeVisible();
  await expect(page.locator("[data-guide]")).toHaveCount(0);
  const rulers = page.locator('[data-command="toggle-rulers"]');
  if (await rulers.getAttribute("aria-pressed") === "false") await rulers.click();
  await page.getByRole("slider", { name: /^Horizontal ruler/ }).click({ position: { x: 48, y: 9 }, timeout: 5000 });
  await expect(page.locator("[data-guide]")).toHaveCount(1);
  await guides.click();
  await expect(page.locator("[data-guide]")).toHaveCount(0);
  await expect(grid).toBeVisible();
  await heading.click();
  await expect(heading).toHaveAttribute("data-studiora-selected", "");

  await page.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect.poll(step).toBe(24);
  const stage = (await page.locator(".canvas-stage").boundingBox())!;
  const verticalRuler = (await page.getByRole("slider", {name: /^Vertical ruler/}).boundingBox())!;
  const horizontalRuler = (await page.getByRole("slider", {name: /^Horizontal ruler/}).boundingBox())!;
  const mobileCanvas = (await iframe.boundingBox())!;
  expect(verticalRuler.x).toBeCloseTo(stage.x, 0);
  expect(horizontalRuler.y).toBeCloseTo(stage.y, 0);
  expect(horizontalRuler.x).toBeCloseTo(mobileCanvas.x, 0);
  expect(verticalRuler.y).toBeCloseTo(mobileCanvas.y, 0);

  await iframe.evaluate((frame: HTMLIFrameElement) => frame.contentWindow?.scrollTo(0, 113));
  // Chromium versions may serialize identical layers once or as a list.
  // Verify the offset of every serialized layer, not its CSSOM spelling.
  await expect.poll(() => grid.evaluate((el) => {
    const css = getComputedStyle(el);
    return css.backgroundPositionY.split(",").every((y) => y.trim() === "-17px") &&
      (css.backgroundImage.match(/linear-gradient\(/g) ?? []).length === 2;
  })).toBe(true);
  await expect(canvas.locator(".canvas-grid")).toHaveCount(0);
  await toggle.click();
  await expect(grid).toHaveCount(0);
  expect(await iframe.evaluate((frame: HTMLIFrameElement & { beforeGrid?: Document }) =>
    frame.beforeGrid === frame.contentDocument,
  )).toBe(true);
});

test("focus view gives the canvas both side panels without resetting the selection", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Focus canvas");
  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" });
  await heading.click();
  const outline = page.getByRole("complementary", { name: "Outline", exact: true });
  const inspector = page.getByRole("complementary", { name: "Inspector", exact: true });
  const stage = page.locator(".canvas-stage");
  const beforeWidth = (await stage.boundingBox())!.width;
  const focus = page.getByRole("button", { name: "Focus canvas" });
  await expect(focus).toBeVisible();
  await focus.click();
  await expect(focus).toHaveAttribute("aria-pressed", "true");
  await expect(outline).toBeHidden();
  await expect(inspector).toBeHidden();
  expect((await stage.boundingBox())!.width).toBeGreaterThan(beforeWidth + 450);
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
  await focus.click();
  await expect(outline).toBeVisible();
  await expect(inspector).toBeVisible();
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
});

test("zoom preserves the desktop document and keeps guides, grid, and ruler aligned while panning", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto("/");
  await createProject(page, "Canvas Zoom");
  const iframe = page.locator("iframe.canvas");
  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  await iframe.evaluate((frame: HTMLIFrameElement) =>
    Object.assign(frame, { beforeZoom: frame.contentDocument, beforeWidth: frame.contentWindow?.innerWidth }));
  const zoom = page.getByRole("combobox", { name: "Zoom level" });
  await expect(zoom).toHaveValue("fit");
  await zoom.selectOption("150");
  await expect(iframe).toHaveAttribute("data-scale", "1.500");
  await page.getByRole("button", { name: "Zoom out", exact: true }).click();
  await expect(zoom).toHaveValue("125");
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect(zoom).toHaveValue("150");
  const pan = page.locator(".canvas-pan");
  await pan.evaluate((el) => { el.scrollLeft = 250; });
  await expect.poll(() => pan.evaluate((el) => el.scrollLeft)).toBe(250);
  const rulers = page.locator('[data-command="toggle-rulers"]');
  if (await rulers.getAttribute("aria-pressed") === "false") await rulers.click();
  const ruler = page.getByRole("slider", { name: /^Horizontal ruler/ });
  const grid = page.locator(".canvas-grid");
  await page.locator('[data-command="toggle-grid"]').click();
  await expect(grid).toHaveCSS("background-size", /^36px 36px(?:, 36px 36px)?$/);
  expect((await ruler.boundingBox())!.x).toBeCloseTo((await iframe.boundingBox())!.x, 0);

  // Add via the ribbon without requiring a click on ruler coordinates.
  await page.getByRole("tab", { name: "View", exact: true }).click();
  const addHorizontal = page.getByRole("button", { name: "Add horizontal guide", exact: true });
  if (!await addHorizontal.isVisible()) await page.getByRole("button", { name: "Canvas aids", exact: true }).click();
  await addHorizontal.click();
  const guide = page.locator('[data-guide^="y:"]');
  await expect(guide).toBeVisible();
  const position = await guide.getAttribute("data-guide");
  const guides = page.locator('[data-command="toggle-guides"]');
  await guides.click();
  await expect(guide).toHaveCount(0);
  await guides.click();
  await expect(guide).toHaveAttribute("data-guide", position!);

  await zoom.selectOption("fit");
  await expect.poll(() => pan.evaluate((el) => el.scrollLeft)).toBe(0);
  expect(await iframe.evaluate((frame: HTMLIFrameElement & { beforeZoom?: Document; beforeWidth?: number }) =>
    frame.beforeZoom === frame.contentDocument && frame.beforeWidth === frame.contentWindow?.innerWidth
  )).toBe(true);
});

test("layout columns keep project margins across pages and reload without entering the preview", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1800, height: 1000 });
  await page.goto("/");
  await createProject(page, "Layout Columns");
  const iframe = page.locator("iframe.canvas");
  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  let writes = 0;
  page.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname.endsWith("/call/2022586983")) writes++;
  });
  const overlay = page.locator(".canvas-layout-guide");
  const lines = overlay.locator("[data-layout-guide-line]");
  const view = () => page.getByRole("tab", { name: "View", exact: true }).click();
  const toggle = page.getByRole("button", { name: "Layout columns", exact: true });
  await view();
  await expect(toggle).toHaveAttribute("aria-pressed", "false", { timeout: 3000 });
  await expect(toggle).toHaveAttribute("aria-keyshortcuts", "Control+'");
  await toggle.focus();
  await page.keyboard.press("Control+Quote");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(lines).toHaveCount(13);
  await expect(lines.first()).toHaveAttribute("data-layout-guide-line", "48");
  await expect(overlay).toHaveCSS("pointer-events", "none");
  await expect(canvas.locator(".canvas-layout-guide")).toHaveCount(0);

  const settings = page.getByRole("button", { name: "Layout margins", exact: true });
  await settings.click();
  const dialog = page.getByRole("dialog", { name: "Layout margins", exact: true });
  await dialog.getByLabel("Desktop margin (px)").fill("72");
  const mobileMargin = dialog.getByLabel("Mobile margin (px)");
  await mobileMargin.fill("180");
  await expect(mobileMargin).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByRole("button", { name: "Apply", exact: true })).toBeDisabled();
  await mobileMargin.fill("24");
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(lines.first()).toHaveAttribute("data-layout-guide-line", "72");
  await settings.click();
  await dialog.getByLabel("Desktop margin (px)").fill("96");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(lines.first()).toHaveAttribute("data-layout-guide-line", "72");

  await page.getByRole("button", { name: "Tablet", exact: true }).first().click();
  await expect(lines).toHaveCount(9);
  await page.getByRole("button", { name: "Mobile", exact: true }).first().click();
  await expect(lines).toHaveCount(5);
  await expect(lines.first()).toHaveAttribute("data-layout-guide-line", "24");
  const search = page.getByRole("complementary", { name: "Outline" }).locator("input").first();
  await search.focus();
  await page.keyboard.press("Control+Quote");
  await expect(lines).toHaveCount(5);
  await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: "About", exact: true }).click();
  await expect(lines.first()).toHaveAttribute("data-layout-guide-line", "24");
  await expect(iframe).toBeVisible();

  await page.reload();
  await expect(lines).toHaveCount(13);
  await expect(lines.first()).toHaveAttribute("data-layout-guide-line", "72");
  expect(writes).toBe(0);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exported = page.getByRole("dialog", { name: "Export as…", exact: true });
  await exported.getByRole("radio", { name: /^Static HTML/ }).check();
  await exported.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exported.locator("code", { hasText: "layout-columns-html-site-0.1.0.zip" })).toBeVisible();
  const guestContext = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const guest = await guestContext.newPage();
    await guest.goto("/__e2e__/layout-guide-export/");
    await expect(guest.getByRole("heading", { name: "What we do" })).toBeVisible();
    await expect(guest.locator(".canvas-layout-guide, [data-layout-guide-line]")).toHaveCount(0);
  } finally {
    await guestContext.close();
  }
  await page.keyboard.press("Escape");
  await view();
  await toggle.click();
  await expect(overlay).toHaveCount(0);
  await page.goto("/");
  await createProject(page, "Other Layout Columns");
  await view();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(lines.first()).toHaveAttribute("data-layout-guide-line", "48");
});

test("resets and undoes the workspace panels without editing the page", async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 950 });
  await page.goto("/");
  await createProject(page, "Reset workspace");
  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" });
  await heading.click();
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
  const outline = page.getByRole("complementary", { name: "Outline", exact: true });
  const inspector = page.getByRole("complementary", { name: "Inspector", exact: true });
  const focus = page.locator('[data-command="view-focus"]');
  const layout = page.getByRole("tab", { name: "View", exact: true });
  await layout.click();
  let saves = 0;
  page.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname.endsWith("/call/2022586983")) saves++;
  });
  await page.locator('[data-command="view-outline"]').click();
  await focus.click();
  await expect(outline).toBeHidden();
  await expect(inspector).toBeHidden();
  const reset = page.locator('[data-command="view-reset-workspace"]');
  await expect(reset).toHaveAccessibleName("Reset workspace panels");
  await reset.press("Enter");
  await expect(outline).toBeVisible();
  await expect(inspector).toBeVisible();
  await expect(focus).toHaveAttribute("aria-pressed", "false");
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
  await expect(reset).toHaveAccessibleName("Undo workspace reset");
  await reset.press("Enter");
  await expect(focus).toHaveAttribute("aria-pressed", "true");
  await focus.click();
  await expect(outline).toBeHidden();
  await expect(inspector).toBeVisible();

  const invoke = async (label: string) => {
    await page.keyboard.press("Control+k");
    const search = page.getByRole("searchbox", { name: "Find a command" });
    await search.fill(label);
    await search.press("Enter");
    await expect(search).toBeHidden();
  };
  await page.setViewportSize({ width: 730, height: 880 });
  await expect(inspector).toBeHidden();
  await invoke("Inspector");
  await expect(inspector).toBeVisible();
  await expect(outline).toBeHidden();
  await invoke("Reset workspace panels");
  await expect(inspector).toBeHidden();
  await expect(outline).toBeHidden();
  await invoke("Undo workspace reset");
  await expect(inspector).toBeVisible();
  await expect(outline).toBeHidden();
  await invoke("Reset workspace panels");
  await page.locator('[data-command="unfold-pages"]').click();
  await expect(outline).toBeVisible();
  await expect(inspector).toBeHidden();
  await invoke("Reset workspace panels");
  await expect(outline).toBeHidden();
  await invoke("Undo workspace reset");
  await expect(outline).toBeVisible();
  await expect(inspector).toBeHidden();
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
  expect(saves).toBe(0);
});
