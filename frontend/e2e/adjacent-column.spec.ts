import { expect, test, type Locator, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

async function copyOf(columns: Locator) {
  return (await columns.allTextContents()).map(copy => copy.trim());
}

async function pickOnCanvas(page: Page, element: Locator) {
  await element.scrollIntoViewIfNeeded();
  const bounds = (await element.boundingBox())!;
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + Math.min(12, bounds.height / 2));
}

test("adds columns from keyboard context and visible edges without losing content or history", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 960 });
  await page.goto("/");
  await createProject(page, "Contextual columns");
  const row = page.frameLocator("iframe.canvas").locator(".content > .columns").first();
  const columns = row.locator(":scope > .column");
  await expect(columns).toHaveCount(2);
  const original = await copyOf(columns);
  await pickOnCanvas(page, columns.first());
  const host = page.locator(".canvas-input-plane");
  if (await host.count()) await host.focus();
  else await page.locator("iframe.canvas").focus();
  await page.keyboard.press("Shift+F10");
  const context = page.getByRole("menu", { name: "Element actions" });
  const insert = context.getByRole("menuitem", { name: "Add column after", exact: true });
  await expect(insert).toBeVisible();
  await insert.focus();
  await page.keyboard.press("Enter");
  await expect(columns).toHaveCount(3);
  await expect(columns.nth(1)).toHaveAttribute("data-studiora-selected", "");
  expect(await copyOf(columns)).toEqual([original[0], "", original[1]]);

  const edge = page.getByRole("button", { name: "Add column before", exact: true }).and(page.locator("[data-column-edge=before]"));
  await expect(edge).toBeVisible();
  await edge.click();
  await expect(columns).toHaveCount(4);
  await expect(columns.nth(1)).toHaveAttribute("data-studiora-selected", "");
  expect(await copyOf(columns)).toEqual([original[0], "", "", original[1]]);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(columns).toHaveCount(3);
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect(columns).toHaveCount(4);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(columns).toHaveCount(4);
  expect(await copyOf(columns)).toEqual([original[0], "", "", original[1]]);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exported = page.getByRole("dialog", { name: "Export as…", exact: true });
  await exported.getByRole("radio", { name: /^Static HTML/ }).check();
  await exported.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exported.locator("code", { hasText: "contextual-columns-html-site-0.1.0.zip" })).toBeVisible();
  const visitorContext = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const visitor = await visitorContext.newPage();
    await visitor.goto("/__e2e__/column-insert-export/");
    const published = visitor.locator(".content > .columns").first();
    for (const [width, flow] of [[390, "column"], [1280, "row"]] as const) {
      await visitor.setViewportSize({ width, height: 900 });
      await expect(published).toHaveCSS("flex-direction", flow);
      const written = published.locator(":scope > .column");
      await expect(written).toHaveCount(4);
      expect(await copyOf(written)).toEqual([original[0], "", "", original[1]]);
    }
    await expect(visitor.locator("[data-column-edge], [data-studiora]")).toHaveCount(0);
  } finally {
    await visitorContext.close();
  }
});

test("protects authored column widths until confirmed and keeps logical edges in RTL and mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 960 });
  await page.goto("/");
  await createProject(page, "Protect authored widths");
  const row = page.frameLocator("iframe.canvas").locator(".content > .columns").first();
  const columns = row.locator(":scope > .column");
  await expect(columns).toHaveCount(2);
  await row.evaluate(el => (el as HTMLElement).click());
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByRole("radio", { name: "Three quarters and one", exact: true }).click();
  await expect(columns.first()).toHaveAttribute("style", /--basis:\s*75%/);
  await pickOnCanvas(page, columns.first());

  await page.getByRole("tab", { name: "Container", exact: true }).click();
  const command = page.locator('[data-command="column-add-before"]');
  await command.click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("Split the selected column’s width");
  await expect(confirm.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(columns).toHaveCount(2);
  await expect(columns.first()).toHaveAttribute("style", /--basis:\s*75%/);
  await command.click();
  await confirm.getByRole("button", { name: "Split and add", exact: true }).click();
  await expect(columns).toHaveCount(3);
  await expect(columns.nth(0)).toHaveAttribute("style", /--basis:\s*37\.5%/);
  await expect(columns.nth(1)).toHaveAttribute("style", /--basis:\s*37\.5%/);
  await expect(columns.nth(2)).toHaveAttribute("style", /--basis:\s*25%/);

  const before = page.locator("[data-column-edge=before]");
  const after = page.locator("[data-column-edge=after]");
  await expect(before).toBeVisible();
  await row.evaluate(el => { el.dir = "rtl"; });
  await expect.poll(async () => (await before.boundingBox())!.x > (await after.boundingBox())!.x).toBe(true);
  await page.getByRole("tab", { name: "View", exact: true }).click();
  await page.locator('[data-command="view-device-mobile"]').click();
  await expect(row).toHaveCSS("flex-direction", "column");
  await expect.poll(async () => {
    const first = await before.boundingBox(), last = await after.boundingBox();
    return !!first && !!last && first.y < last.y;
  }).toBe(true);
});
