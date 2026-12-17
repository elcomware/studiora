import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("duplicates a weighted native row with the shortcut or as an empty skeleton", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Duplicate authored rows");
  const canvas = page.frameLocator("iframe.canvas");
  const rows = canvas.locator(".content > .columns");
  await expect(rows).toHaveCount(1);
  await rows.first().evaluate(el => (el as HTMLElement).click());
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await inspector.getByLabel(/^Anchor/).fill("one-original-row");
  await expect(rows.first()).toHaveAttribute("id", "one-original-row");
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByRole("radio", { name: "Wide centre", exact: true }).click();
  const focused = page.locator(".editor-page-structure button[data-outline-path='page:home/0']");
  await focused.focus();
  await focused.press("Control+d");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1).getByRole("heading", { name: "What we do", exact: true })).toBeVisible();
  await expect(rows.nth(1)).toHaveAttribute("data-studiora-selected", "");
  await expect(canvas.locator("#one-original-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect(rows).toHaveCount(2);
  await rows.first().evaluate(el => (el as HTMLElement).click());
  await page.getByRole("tab", { name: "Format", exact: true }).click();
  await page.locator('[data-command="duplicate-empty"]').click();
  await expect(rows).toHaveCount(3);
  const empty = rows.nth(1);
  await expect(empty).toHaveAttribute("data-studiora-selected", "");
  await expect(empty.locator(":scope > .column")).toHaveCount(3);
  await expect(empty).toHaveText(/^\s*$/);
  expect(await empty.locator(":scope > .column").evaluateAll(cells =>
    cells.map(cell => (cell as HTMLElement).style.getPropertyValue("--basis").trim()))).toEqual(["25%", "50%", "25%"]);
  await expect(rows.first().getByRole("heading", { name: "What we do", exact: true })).toBeVisible();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(rows).toHaveCount(3);
  await expect(empty).toHaveText(/^\s*$/);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const output = page.getByRole("dialog", { name: "Export as…", exact: true });
  await output.getByRole("radio", { name: /^Static HTML/ }).check();
  await output.getByRole("button", { name: "Export", exact: true }).click();
  await expect(output.locator("code", { hasText: "duplicate-authored-rows-html-site-0.1.0.zip" })).toBeVisible();
  const visitor = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const exported = await visitor.newPage();
    await exported.goto("/__e2e__/duplicate-row-export/");
    const authored = exported.locator(".content > .columns");
    await expect(authored).toHaveCount(3);
    await expect(authored.nth(1)).toHaveText(/^\s*$/);
    await expect(authored.nth(2).getByRole("heading", { name: "What we do", exact: true })).toBeVisible();
    await expect(exported.locator("#one-original-row")).toHaveCount(1);
    await expect(exported.locator("[data-studiora]")).toHaveCount(0);
  } finally {
    await visitor.close();
  }
});
