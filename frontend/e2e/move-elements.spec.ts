import { expect, test, type Locator, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

async function drag(page: Page, from: Locator, to: Locator, vertical = 0.5, horizontal = 0.5) {
  await expect(from).toBeVisible();
  await expect(to).toBeVisible();
  const a = (await from.boundingBox())!, b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 2, { steps: 4 });
  const x = b.x + b.width * horizontal, y = b.y + b.height * vertical;
  await page.mouse.move(x, y, { steps: 18 });
  await page.mouse.move(x + 1, y + 1);
  await page.mouse.up();
}

test("moves a block by keyboard and by dragging between canvas and outline without a reload", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Move Elements");
  const frame = page.locator("iframe.canvas");
  const canvas = frame.contentFrame();
  const outline = page.locator(".editor-page-structure");
  const first = canvas.locator('[data-studiora="page:home/0/0"]');
  const second = canvas.locator('[data-studiora="page:home/0/1"]');
  const selected = canvas.getByRole("heading", { name: "What we do" });
  await selected.click();
  await expect(selected).toHaveAttribute("data-studiora-selected", "");
  await frame.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforeMove: el.contentDocument }));

  const outlineMove = outline.getByRole("button", { name: "Move to…" });
  await outlineMove.focus();
  await outlineMove.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Move to…" });
  const destination = dialog.getByLabel("Destination");
  await expect(destination).toBeFocused();
  const option = destination.getByRole("option", { name: /^Inside 1\.2 · Column$/ });
  await destination.selectOption((await option.getAttribute("value"))!);
  await dialog.getByRole("button", { name: "Move element", exact: true }).press("Enter");
  await expect(second.getByRole("heading", { name: "What we do" })).toBeVisible();
  await expect(first.getByRole("heading", { name: "What we do" })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(first.getByRole("heading", { name: "What we do" })).toBeVisible();

  await selected.click();
  const canvasMove = page.getByRole("group", { name: "Selected element actions" }).getByRole("button", { name: "Move to…" });
  const outlineColumn = outline.locator('[data-outline-path="page:home/0/1"]').locator("..");
  await drag(page, canvasMove, outlineColumn);
  await expect(second.getByRole("heading", { name: "What we do" })).toBeVisible();
  await expect(first.getByRole("heading", { name: "What we do" })).toHaveCount(0);
  await expect(selected).toHaveAttribute("data-studiora-selected", "");

  const sibling = first.getByText("Describe your main service.", { exact: true });
  await drag(page, outlineMove, sibling, 0.17);
  await expect(first.getByRole("heading", { name: "What we do" })).toBeVisible();
  await expect(second.getByRole("heading", { name: "What we do" })).toHaveCount(0);
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await frame.evaluate((el: HTMLIFrameElement & { beforeMove?: Document }) => el.contentDocument === el.beforeMove)).toBe(true);
});

test("moves a weighted column by keyboard and in RTL or stacked layouts, with one undo", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Move weighted columns");
  const canvas = page.frameLocator("iframe.canvas");
  const root = canvas.locator(".content > .columns");
  const layout = page.getByRole("complementary", { name: "Inspector" });
  await expect(root).toHaveCount(1);
  await root.evaluate(el => (el as HTMLElement).click());
  await layout.getByRole("tab", { name: "Layout", exact: true }).click();
  await layout.getByRole("radio", { name: "Wide centre", exact: true }).click();
  await page.getByRole("tab", { name: "Container", exact: true }).click();
  await page.locator('[data-command="row-add-below"]').click();
  const rows = canvas.locator(".content > .group > .columns");
  await expect(rows).toHaveCount(2);
  const a = rows.first(), b = rows.nth(1);
  await b.evaluate(el => (el as HTMLElement).click());
  await layout.getByRole("tab", { name: "Layout", exact: true }).click();
  await layout.getByRole("radio", { name: "Wide centre", exact: true }).click();
  const cells = (row: Locator) => row.locator(":scope > .column");
  const widths = (row: Locator) => cells(row).evaluateAll(nodes =>
    nodes.map(el => (el as HTMLElement).style.getPropertyValue("--basis").trim()));
  expect(await widths(a)).toEqual(["25%", "50%", "25%"]);
  expect(await widths(b)).toEqual(["25%", "50%", "25%"]);

  const pick = cells(a).nth(1);
  await expect(pick.getByRole("heading", { name: "Why us", exact: true })).toBeVisible();
  const target = cells(b).nth(1);
  const targetPath = (await target.getAttribute("data-studiora"))!;
  const position = targetPath.split("/").slice(1).map(n => Number(n) + 1).join(".");
  await pick.evaluate(el => (el as HTMLElement).click());
  const move = page.locator(".editor-page-structure").getByRole("button", { name: "Move to…" });
  await move.focus();
  await move.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Move to…" });
  const choice = dialog.getByLabel("Destination");
  await expect(choice).toBeFocused();
  await choice.selectOption({ label: `Before ${position} · Column` });
  await dialog.getByRole("button", { name: "Move element", exact: true }).press("Enter");
  await expect.poll(() => widths(a)).toEqual(["50%", "50%"]);
  await expect.poll(() => widths(b)).toEqual(["25%", "25%", "25%", "25%"]);
  await expect(cells(b).nth(1)).toHaveAttribute("data-studiora-selected", "");
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect.poll(() => widths(a)).toEqual(["25%", "50%", "25%"]);
  await expect.poll(() => widths(b)).toEqual(["25%", "50%", "25%"]);
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect.poll(() => widths(b)).toEqual(["25%", "25%", "25%", "25%"]);

  // Restore the same fixture and move the far-right logical leading edge in RTL.
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect.poll(() => widths(b)).toEqual(["25%", "50%", "25%"]);
  await page.getByRole("tab", { name: "View", exact: true }).click();
  await page.locator('[data-command="view-rtl"]').click();
  await expect(b).toHaveCSS("direction", "rtl");
  await pick.evaluate(el => (el as HTMLElement).click());
  await target.scrollIntoViewIfNeeded();
  await drag(page, move, target, 0.5, 0.82);
  await expect.poll(() => widths(a)).toEqual(["50%", "50%"]);
  await expect.poll(() => widths(b)).toEqual(["25%", "25%", "25%", "25%"]);
  await expect(cells(b).nth(1)).toHaveAttribute("data-studiora-selected", "");

  // On phone the same row is physically stacked, so its leading edge is top.
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect.poll(() => widths(b)).toEqual(["25%", "50%", "25%"]);
  await page.getByRole("tab", { name: "View", exact: true }).click();
  await page.locator('[data-command="view-device-mobile"]').click();
  await expect(b).toHaveCSS("flex-direction", "column");
  await pick.evaluate(el => (el as HTMLElement).click());
  await target.scrollIntoViewIfNeeded();
  await drag(page, move, target, 0.17);
  await expect.poll(() => widths(a)).toEqual(["50%", "50%"]);
  await expect.poll(() => widths(b)).toEqual(["25%", "25%", "25%", "25%"]);
  await expect(cells(b).nth(1)).toHaveAttribute("data-studiora-selected", "");
  await expect(cells(b).nth(1).getByRole("heading", { name: "Why us", exact: true })).toBeVisible();
  await expect(a.getByRole("heading", { name: "Why us", exact: true })).toHaveCount(0);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const output = page.getByRole("dialog", { name: "Export as…", exact: true });
  await output.getByRole("radio", { name: /^Static HTML/ }).check();
  await output.getByRole("button", { name: "Export", exact: true }).click();
  await expect(output.locator("code", { hasText: "move-weighted-columns-html-site-0.1.0.zip" })).toBeVisible();
  const visitor = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const exported = await visitor.newPage();
    await exported.goto("/__e2e__/column-move-export/");
    const final = exported.locator(".content > .group > .columns");
    await expect(final).toHaveCount(2);
    await expect(final.nth(1).getByRole("heading", { name: "Why us", exact: true })).toBeVisible();
    await expect(exported.getByRole("heading", { name: "Why us", exact: true })).toHaveCount(1);
    await expect.poll(() => widths(final.first())).toEqual(["50%", "50%"]);
    await expect.poll(() => widths(final.nth(1))).toEqual(["25%", "25%", "25%", "25%"]);
    await expect(exported.locator("[data-studiora]")).toHaveCount(0);
  } finally {
    await visitor.close();
  }
});
