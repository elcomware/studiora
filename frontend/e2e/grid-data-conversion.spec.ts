import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("converts a text grid to a semantic table and back without dropping authored data", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1650, height: 960 });
  await page.goto("/");
  await createProject(page, "Grid data conversion");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await page.getByRole("button", { name: "Paste cells from a spreadsheet", exact: true }).click();
  const paste = page.getByRole("dialog", { name: "Paste spreadsheet cells" });
  await paste.getByRole("textbox", { name: "Spreadsheet cells" }).fill("Term\tMeaning\nÉlan\tImpulse");
  await paste.getByRole("radio", { name: "Layout grid", exact: true }).check();
  await paste.getByRole("button", { name: "Insert cells", exact: true }).click();

  const canvas = page.frameLocator("iframe.canvas");
  const grid = canvas.locator("[data-studiora-grid]").filter({ hasText: "Élan" });
  const table = canvas.getByRole("table").filter({ hasText: "Élan" });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await expect(grid.locator("[data-grid-cell]")).toHaveText(["Term", "Meaning", "Élan", "Impulse"]);
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByRole("button", { name: "Convert to data table", exact: true }).click({ timeout: 4000 });
  const toTable = page.getByRole("dialog", { name: "Convert to data table", exact: true });
  await toTable.getByRole("checkbox", { name: "First row is a header" }).check();
  await toTable.getByRole("button", { name: "Convert", exact: true }).click();
  await expect(table.getByRole("columnheader", { name: "Term", exact: true })).toBeVisible();
  await expect(table.getByRole("cell", { name: "Impulse", exact: true })).toBeVisible();
  await expect(grid).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(grid).toBeVisible();
  await expect(table).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect(table).toBeVisible();
  await table.getByRole("cell", { name: "Impulse", exact: true }).click();

  await ribbon.getByRole("tab", { name: "Table Layout", exact: true }).click({ timeout: 5000 });
  await page.getByRole("button", { name: "Convert to layout grid", exact: true }).click();
  const toGrid = page.getByRole("dialog", { name: "Convert to layout grid", exact: true });
  await expect(toGrid).toContainText("The header becomes a bold first row; it is no longer a table header.");
  await toGrid.getByRole("button", { name: "Convert", exact: true }).click();
  await expect(grid.locator("[data-grid-cell]")).toHaveText(["Term", "Meaning", "Élan", "Impulse"]);
  await expect(grid.getByText("Term", { exact: true })).toHaveCSS("font-weight", "600");
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(table.getByRole("columnheader", { name: "Term", exact: true })).toBeVisible();
  await table.getByRole("cell", { name: "Impulse", exact: true }).click();
  await ribbon.getByRole("tab", { name: "Table Layout", exact: true }).click({ timeout: 5000 });
  await page.getByRole("button", { name: "Select table", exact: true }).click({ timeout: 5000 });
  await inspector.getByRole("tab", { name: "Content", exact: true }).click({ timeout: 5000 });
  await inspector.locator("#f-caption").fill("Important caption", { timeout: 5000 });
  await expect(table.locator("caption")).toHaveText("Important caption");
  await ribbon.getByRole("tab", { name: "Table Layout", exact: true }).click();
  await page.getByRole("button", { name: "Convert to layout grid", exact: true }).click();
  await expect(toGrid.getByRole("button", { name: "Convert", exact: true })).toBeDisabled();
  await expect(toGrid.getByRole("status")).toContainText("This block contains");
  await toGrid.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(table.locator("caption")).toHaveText("Important caption");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exported = page.getByRole("dialog", { name: "Export as…", exact: true });
  await exported.getByRole("radio", { name: /^Static HTML/ }).check();
  await exported.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exported.locator("code", { hasText: "grid-data-conversion-html-site-0.1.0.zip" })).toBeVisible();
  const guest = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const visitor = await guest.newPage();
    await visitor.goto("/__e2e__/grid-data-export/");
    await expect(visitor.getByRole("columnheader", { name: "Term", exact: true })).toBeVisible();
    await expect(visitor.getByRole("cell", { name: "Impulse", exact: true })).toBeVisible();
    await expect(visitor.locator("caption", { hasText: "Important caption" })).toBeVisible();
  } finally {
    await guest.close();
  }
});
