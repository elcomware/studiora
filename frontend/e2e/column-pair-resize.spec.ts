import { expect, test, type Locator, type Page } from "@playwright/test";
import axe from "axe-core";
import type { AxeResults } from "axe-core";
import { createProject } from "./fixtures/create-project";

async function pickRow(page: Page, row: Locator) {
  await row.scrollIntoViewIfNeeded();
  const bounds = (await row.boundingBox())!;
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + Math.min(10, bounds.height / 2));
}

const sizes = (row: Locator) => row.locator(":scope > .column").evaluateAll(cells =>
  cells.map(cell => Math.round(cell.getBoundingClientRect().width)));

test("resizes a rendered column pair with no draft writes and keeps one undo", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Resize a native column pair");
  const canvas = page.frameLocator("iframe.canvas");
  const row = canvas.locator(".content > .columns").filter({ hasText: "What we do" });
  await expect(row.locator(":scope > .column")).toHaveCount(2);
  await pickRow(page, row);
  const handle = page.getByRole("separator", { name: "Resize adjacent columns", exact: true });
  await expect(handle).toBeVisible();
  await expect(handle).toHaveAttribute("aria-valuenow", "50");
  await page.evaluate(axe.source);
  const violations = await handle.evaluate(async element => {
    const runtime = (window as typeof window & { axe: { run: (element: Element) => Promise<AxeResults> } }).axe;
    return (await runtime.run(element)).violations.map(violation => violation.id);
  });
  expect(violations).toEqual([]);
  const original = await sizes(row);

  let writes = 0;
  page.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname.endsWith("/call/2022586983")) writes++;
  });

  const bounds = (await handle.boundingBox())!;
  const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y, { steps: 6 });
  await expect.poll(async () => (await sizes(row))[0]).toBeGreaterThan(original[0] + 35);
  await expect(handle).not.toHaveAttribute("aria-valuenow", "50");
  expect(writes).toBe(0);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(() => sizes(row)).toEqual(original);
  expect(writes).toBe(0);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 75, y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await sizes(row))[0]).toBeLessThan(original[0] - 30);
  const resized = await sizes(row);
  expect(resized[0] + resized[1]).toBeCloseTo(original[0] + original[1], -1);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  expect(writes).toBe(1);

  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect.poll(() => sizes(row)).toEqual(original);
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect.poll(() => sizes(row)).toEqual(resized);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect.poll(() => sizes(row)).toEqual(resized);
  await expect(row.getByRole("heading", { name: "What we do", exact: true })).toBeVisible();

  const authored = await row.locator(":scope > .column").evaluateAll(cells => cells.map(cell =>
    (cell as HTMLElement).style.getPropertyValue("--basis").trim(),
  ));
  expect(authored.every(value => /^\d+(?:\.\d+)?%$/.test(value))).toBe(true);
  expect(authored.reduce((total, width) => total + parseFloat(width), 0)).toBeCloseTo(100);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exported = page.getByRole("dialog", { name: "Export as…", exact: true });
  await exported.getByRole("radio", { name: /^Static HTML/ }).check();
  await exported.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exported.locator("code", { hasText: "resize-a-native-column-pair-html-site-0.1.0.zip" })).toBeVisible();
  const visitorContext = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const visitor = await visitorContext.newPage();
    await visitor.goto("/__e2e__/column-pair-export/");
    const rendered = visitor.locator(".content > .columns").filter({ hasText: "What we do" });
    await expect(rendered).toBeVisible();
    const applied = () => rendered.locator(":scope > .column").evaluateAll(cells => cells.map(cell =>
      (cell as HTMLElement).style.getPropertyValue("--basis").trim(),
    ));
    await visitor.setViewportSize({ width: 1280, height: 900 });
    expect(await applied()).toEqual(authored);
    await expect(rendered).toHaveCSS("flex-direction", "row");
    await visitor.setViewportSize({ width: 390, height: 900 });
    expect(await applied()).toEqual(authored);
    await expect(rendered).toHaveCSS("flex-direction", "column");
    await expect(visitor.locator("[data-column-resize], [data-studiora]")).toHaveCount(0);
  } finally {
    await visitorContext.close();
  }
});

test("uses the visual RTL direction for keyboard editing and hides the handle on a mobile stack", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Resize columns with a keyboard");
  const canvas = page.frameLocator("iframe.canvas");
  const row = canvas.locator(".content > .columns").filter({ hasText: "What we do" });
  await expect(row.locator(":scope > .column")).toHaveCount(2);
  await pickRow(page, row);
  await page.getByRole("tab", { name: "View", exact: true }).click();
  await page.locator('[data-command="view-rtl"]').click();
  const handle = page.getByRole("separator", { name: "Resize adjacent columns", exact: true });
  await expect(handle).toBeVisible();
  await expect(row).toHaveCSS("direction", "rtl");
  await handle.press("Shift+ArrowLeft");
  await expect(handle).toHaveAttribute("aria-valuenow", "55");
  await handle.press("ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "54");
  await page.locator('[data-command="view-device-mobile"]').click();
  await expect(row).toHaveCSS("flex-direction", "column");
  await expect(handle).toHaveCount(0);
});

test("drags a weighted pair without changing its neighbour and Alt bypasses the snap", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Resize weighted tracks");
  const canvas = page.frameLocator("iframe.canvas");
  const row = canvas.locator(".content > .columns").filter({ hasText: "What we do" });
  await expect(row).toHaveCount(1);
  await row.evaluate(el => (el as HTMLElement).click());
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByRole("radio", { name: "Wide centre", exact: true }).click();
  const cells = row.locator(":scope > .column");
  await expect(cells).toHaveCount(3);
  const original = await sizes(row);
  await expect(cells.first()).toHaveAttribute("style", /--basis:\s*25%/);
  const joint = page.locator('[data-column-resize="1"]');
  await expect(joint).toBeVisible();
  const b = (await joint.boundingBox())!;
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  // Move toward an equal local split (37.5% of the row per cell);
  // the unselected cell already owns exactly 25% of the row.
  const scale = Number(await page.locator("iframe.canvas").getAttribute("data-scale"));
  const pairWidth = await cells.nth(1).evaluate(el =>
    el.getBoundingClientRect().width + el.nextElementSibling!.getBoundingClientRect().width);
  const dx = -0.165 * pairWidth * scale;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 5 });
  await expect(joint).toHaveAttribute("aria-valuenow", "37.5");
  const preview = await sizes(row);
  expect(preview[0]).toBe(original[0]);
  expect(preview[1]).toBeLessThan(original[1]);
  expect(preview[2]).toBeGreaterThan(original[2]);
  await page.keyboard.down("Alt");
  await page.mouse.move(x + dx + 2, y);
  await expect(joint).not.toHaveAttribute("aria-valuenow", "37.5");
  await page.mouse.up();
  await page.keyboard.up("Alt");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await expect(cells.first()).toHaveAttribute("style", /--basis:\s*25%/);
  const widths = await cells.evaluateAll(nodes => nodes.map(el => parseFloat((el as HTMLElement).style.getPropertyValue("--basis"))));
  expect(widths[1]).not.toBe(37.5);
  expect(widths[1] + widths[2]).toBeCloseTo(75, 3);
  expect((await sizes(row))[0]).toBe(original[0]);
});

test("snaps a dragged shared boundary to the visible layout guide and Alt bypasses it", async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 1000 });
  await page.goto("/");
  await createProject(page, "Physical guides");
  const canvas = page.frameLocator("iframe.canvas");
  const row = canvas.locator(".content > .columns").filter({ hasText: "What we do" });
  await expect(row).toHaveCount(1);
  await row.evaluate(el => (el as HTMLElement).click());
  await page.getByRole("tab", { name: "View", exact: true }).click();
  await page.getByRole("button", { name: "Layout columns", exact: true }).click();
  const line = page.locator("[data-layout-guide-line]").nth(5);
  const joint = page.locator('[data-column-resize="0"]');
  await expect(joint).toBeVisible();
  const b = (await joint.boundingBox())!;
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  const target = (await line.boundingBox())!.x;
  expect(Math.abs(x - target)).toBeGreaterThan(20);
  // Saving and rendering are separate. A stale canvas intentionally drops its
  // handles; only a present, measured boundary can satisfy either assertion.
  const atBoundary = (expected: number, matches: (distance: number) => boolean) =>
    joint.evaluateAll(handles => {
      if (handles.length !== 1) return null;
      const { x, width } = handles[0].getBoundingClientRect();
      return width > 0 ? x + width / 2 : null;
    }).then(next => next !== null && matches(Math.abs(next - expected)));
  const withinOnePixel = (distance: number) => distance < 1;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(target + 4, y, { steps: 5 });
  await expect.poll(() => atBoundary(target, withinOnePixel), { message: "the visible handle aligns with the guide" }).toBe(true);
  await page.keyboard.down("Alt");
  await page.mouse.move(target + 5, y);
  await expect.poll(() => atBoundary(target, distance => distance > 2), { message: "Alt moves the visible handle away from the guide" }).toBe(true);
  await page.keyboard.up("Alt");
  await page.mouse.move(target + 3, y);
  await expect.poll(() => atBoundary(target, withinOnePixel), { message: "the visible handle aligns with the guide" }).toBe(true);
  await page.mouse.up();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await expect.poll(() => atBoundary(target, withinOnePixel), { message: "the visible handle aligns with the guide" }).toBe(true);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect.poll(() => atBoundary(x, withinOnePixel), { message: "Undo restores the original visible boundary" }).toBe(true);
});

test("container hits its visual edges, previews Inspector values, and saves one resize", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/");
  await createProject(page, "Canvas box resize");
  const dir = new URL(page.url()).searchParams.get("studio");
  const read = async () => (await (await page.request.post("/call/1548551897", { data: [dir] })).json()).design;
  const doc = await read();
  const home = doc.pages.find((p: {home?: boolean}) => p.home);
  home.nodes = [{ type: "group", props: { layout: "stack" }, children: [
    { type: "group", props: { anchor: "resize-box", layout: "stack", boxWidth: "280px", boxHeight: "160px", marginTop: "18px", marginLeft: "24px" },
      children: [{ type: "paragraph", props: {text: "The contents stay in the container."} }] },
  ] }];
  expect((await (await page.request.post("/call/2022586983", { data: [dir, doc] })).json()).saved).toBe(true);
  await page.reload();
  const box = page.frameLocator("iframe.canvas:not(.template-preview-frame)").locator("#resize-box");
  await expect(box).toBeVisible();
  const select = () => box.click({ position: { x: 200, y: 100 } });
  await select();
  const rect = () => box.evaluate(el => {
    const r = el.getBoundingClientRect();
    return [r.left, r.top, r.right, r.bottom, r.width, r.height].map(Math.round);
  });
  const original = await rect();
  const start = async (id: string, dx: number, dy: number) => {
    const handle = page.locator(`[data-box-resize="${id}"]`);
    await expect(handle).toBeVisible({ timeout: 3000 });
    const spot = (await handle.boundingBox())!;
    const x = spot.x + spot.width / 2, y = spot.y + spot.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 5 });
  };
  const before = await read();
  await start("se", 50, 35);
  const preview = await rect();
  expect(preview[4]).toBeGreaterThan(original[4] + 30);
  expect(preview[5]).toBeGreaterThan(original[5] + 20);
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await expect(inspector.locator('input[id^="st-boxWidth"]')).toHaveValue(`${preview[4]}px`);
  expect(await read()).toEqual(before);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(rect).toEqual(original);
  expect(await read()).toEqual(before);

  await start("nw", 32, 25);
  const shrunk = await rect();
  expect(shrunk[0]).toBeGreaterThan(original[0] + 10);
  expect(shrunk[1]).toBeGreaterThan(original[1] + 10);
  expect(Math.abs(shrunk[2] - original[2])).toBeLessThanOrEqual(2);
  expect(Math.abs(shrunk[3] - original[3])).toBeLessThanOrEqual(2);
  await page.mouse.up();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await expect(inspector.locator('input[id^="st-boxWidth"]')).toHaveValue(`${shrunk[4]}px`);
  await expect(inspector.locator('input[id^="st-boxHeight"]')).toHaveValue(`${shrunk[5]}px`);
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect.poll(rect).toEqual(original);
  await page.getByRole("button", { name: "Redo", exact: true }).press("Enter");
  await expect.poll(rect).toEqual(shrunk);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect.poll(rect).toEqual(shrunk);
  await expect(box.getByText("The contents stay in the container.")).toBeVisible();
  const saved = (await read()).pages.find((p: { home?: boolean }) => p.home).nodes[0].children[0].props;
  expect(saved).toMatchObject({ boxWidth: "280px", boxHeight: "160px",
    "boxWidth@desktop": `${shrunk[4]}px`, "boxHeight@desktop": `${shrunk[5]}px` });
  const devices = page.getByRole("group", { name: "Canvas width" });
  await devices.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect.poll(async () => (await rect()).slice(4)).toEqual(original.slice(4));
  await box.click({ position: { x: 110, y: 75 } });
  const right = page.getByRole("button", { name: "Resize: Right edge", exact: true });
  await right.press("Shift+ArrowLeft");
  await expect.poll(async () => (await rect()).slice(4)).toEqual([original[4] - 12, original[5]]);
  await expect(inspector.locator('input[id^="st-boxWidth"]')).toHaveValue(`${original[4] - 12}px`);
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect.poll(async () => (await rect()).slice(4)).toEqual(original.slice(4));
  await devices.getByRole("button", { name: "Desktop", exact: true }).click();
  await expect.poll(() => rect()).toEqual(shrunk);
  await select();
  await page.getByRole("tab", { name: "View", exact: true }).click();
  const rtl = page.locator('[data-command="view-rtl"]');
  await rtl.click();
  await expect(box).toHaveCSS("direction", "rtl");
  const rtlStart = await rect();
  await start("e", -28, 0);
  const rtlEnd = await rect();
  expect(Math.abs(rtlStart[0] - rtlEnd[0])).toBeLessThanOrEqual(2);
  expect(rtlEnd[2]).toBeLessThan(rtlStart[2] - 15);
  await page.mouse.up();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  const rtlProps = (await read()).pages.find((p: { home?: boolean }) => p.home).nodes[0].children[0].props;
  expect(rtlProps["marginRight@desktop"]).toMatch(/^[1-9]\d*px$/);
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect.poll(rect).toEqual(rtlStart);
  await rtl.click();
  await expect.poll(rect).toEqual(shrunk);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exported = page.getByRole("dialog", { name: "Export as…", exact: true });
  await exported.getByRole("radio", { name: /^Static HTML/ }).check();
  await exported.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exported.locator("code", { hasText: "canvas-box-resize-html-site-0.1.0.zip" })).toBeVisible();
  const guest = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 1280, height: 900 } });
  try {
    const visitor = await guest.newPage();
    await visitor.goto("/__e2e__/canvas-box-resize/");
    const actual = visitor.locator("#resize-box");
    await expect(actual).toHaveCSS("width", `${shrunk[4]}px`);
    await expect(actual).toHaveCSS("height", `${shrunk[5]}px`);
    await expect(actual.getByText("The contents stay in the container.")).toBeVisible();
  } finally { await guest.close(); }
});
