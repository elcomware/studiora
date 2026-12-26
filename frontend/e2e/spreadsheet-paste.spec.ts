import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("pastes spreadsheet values into a native header table or a layout grid in one edit", async ({ page, browser, browserName, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 970 });
  await page.goto("/");
  await createProject(page, "Spreadsheet cells");
  const canvas = page.frameLocator("iframe.canvas");
  const open = async () => {
    await page.getByRole("tab", { name: "Components", exact: true }).click();
    await page.getByRole("button", { name: "Paste cells from a spreadsheet", exact: true }).click({ timeout: 3000 });
  };
  const dialog = page.getByRole("dialog", { name: "Paste spreadsheet cells" });
  const input = dialog.getByRole("textbox", { name: "Spreadsheet cells" });
  const insert = dialog.getByRole("button", { name: "Insert cells", exact: true });
  await open();
  await expect(input).toBeFocused();
  await expect(insert).toBeDisabled();
  const cells = 'Item\tBudget\nJoël\t=SUM(A1:A2)\n<b>Literal</b>\t3';
  if (browserName === "chromium") {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.evaluate(value => navigator.clipboard.writeText(value), cells);
    await page.keyboard.press("Control+V");
    await expect(input).toHaveValue(cells);
  } else {
    await page.keyboard.insertText(cells);
  }
  await dialog.getByRole("checkbox", { name: "First row is a header" }).check();
  await expect(dialog.getByRole("status")).toContainText("3 rows × 2 columns");
  await expect(dialog.getByRole("columnheader", { name: "Item", exact: true })).toBeVisible();
  await expect(canvas.getByRole("table")).toHaveCount(0);
  await insert.click();
  const table = canvas.getByRole("table").filter({ hasText: "Joël" });
  await expect(table.getByRole("columnheader", { name: "Item", exact: true })).toBeVisible();
  await expect(table.getByRole("cell", { name: "=SUM(A1:A2)", exact: true })).toBeVisible();
  await expect(table.getByRole("cell", { name: "<b>Literal</b>", exact: true })).toBeVisible();
  await expect(table.locator("b")).toHaveCount(0);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(table).toBeVisible();

  await open();
  const over = Array.from({ length: 13 }, (_, i) => `Line ${i}`).join("\n");
  await input.fill(over);
  await dialog.getByRole("radio", { name: "Layout grid", exact: true }).check();
  await expect(dialog.getByRole("status")).toContainText("12 rows and 12 columns");
  await expect(insert).toBeDisabled();
  await input.fill("Morning\tAfternoon\nÉcrire\tLire");
  await dialog.getByRole("checkbox", { name: "First row is a header" }).check();
  await insert.click();
  const grid = canvas.locator("[data-studiora-grid]").filter({ hasText: "Morning" });
  const items = grid.locator("[data-grid-cell]");
  await expect(items).toHaveText(["Morning", "Afternoon", "Écrire", "Lire"]);
  await expect(items.first().getByText("Morning")).toHaveCSS("font-weight", "600");
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(grid).toHaveCount(0);
  await expect(table).toBeVisible();
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect(grid).toBeVisible();

  await open();
  await input.fill('"bad quote');
  await expect(insert).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(grid).toHaveCount(1);
  await expect(table).toHaveCount(1);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exported = page.getByRole("dialog", { name: "Export as…", exact: true });
  await exported.getByRole("radio", { name: /^Static HTML/ }).check();
  await exported.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exported.locator("code", { hasText: "spreadsheet-cells-html-site-0.1.0.zip" })).toBeVisible();
  const guestContext = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const visitor = await guestContext.newPage();
    await visitor.goto("/__e2e__/spreadsheet-export/");
    await expect(visitor.getByRole("columnheader", { name: "Item", exact: true })).toBeVisible();
    await expect(visitor.getByRole("cell", { name: "<b>Literal</b>", exact: true })).toBeVisible();
    await expect(visitor.locator("[data-grid-cell]")).toHaveText(["Morning", "Afternoon", "Écrire", "Lire"]);
  } finally {
    await guestContext.close();
  }
});

test("keeps the spreadsheet paste dialog localized without changing authored content", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 970 });
  await page.goto("/");
  await createProject(page, "Spreadsheet in French");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  await page.getByRole("tab", { name: "Composants", exact: true }).click();
  await page.getByRole("button", { name: "Coller des cellules de tableur", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Coller des cellules de tableur" });
  await dialog.getByRole("textbox", { name: "Cellules du tableur" }).fill("Item\tPrice\nOpen\t4");
  await dialog.getByRole("radio", { name: "Grille de mise en page", exact: true }).check();
  await expect(dialog.getByRole("status")).toHaveText("2 lignes × 2 colonnes");
  await dialog.getByRole("button", { name: "Insérer les cellules", exact: true }).click();
  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.locator("html")).toHaveAttribute("lang", "en");
  await expect(canvas.locator("[data-grid-cell]")).toHaveText(["Item", "Price", "Open", "4"]);
});
