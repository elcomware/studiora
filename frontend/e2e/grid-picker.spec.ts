import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test.use({ actionTimeout: 8_000 });

test("the Container picker previews a 4 by 3 grid without changing the project between choices", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/");
  await createProject(page, "Grid size fixture");
  await page.getByRole("tab", {name:"Container",exact:true}).click();
  await page.locator('[data-command="container-add"]').click();
  const picker = page.getByRole("dialog",{name:"Add container",exact:true});
  await expect(picker.locator('[data-container-choice="grid"]')).toBeVisible();
  await picker.locator('[data-container-choice="grid"]').click();
  const sizes = picker.getByRole("grid",{name:"Grid size",exact:true});
  await expect(sizes.getByRole("gridcell")).toHaveCount(144);
  const cell = sizes.getByRole("gridcell",{name:"4 columns, 3 rows",exact:true});
  await cell.hover();
  await expect(picker.getByText("4 × 3",{exact:true})).toBeVisible();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  await expect(canvas.locator("[data-studiora-grid]")).toHaveCount(0);
  const columns = picker.getByRole("spinbutton",{name:"Columns",exact:true});
  const rows = picker.getByRole("spinbutton",{name:"Rows",exact:true});
  await columns.fill("4");
  await rows.fill("3");
  await picker.getByRole("button",{name:"Insert grid",exact:true}).click();
  await expect(canvas.locator("[data-studiora-grid]")).toHaveCount(1);
  const grid = canvas.locator("[data-studiora-grid]");
  await expect(grid).toHaveCSS("display", "grid");
  await expect(grid.locator("[data-grid-cell]")).toHaveCount(12);
  expect(await grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length)).toBe(4);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  await page.reload();
  await expect(grid.locator("[data-grid-cell]")).toHaveCount(12);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exported = page.getByRole("dialog", { name: "Export as…" });
  await exported.getByRole("radio", { name: /^Static HTML/ }).check();
  await exported.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exported.locator("code", { hasText: "grid-size-fixture-html-site-0.1.0.zip" })).toBeVisible();
  const visitor = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const published = await visitor.newPage();
    await published.goto("/__e2e__/grid-export/");
    const portable = published.locator("[data-studiora-grid]");
    await expect(portable).toHaveCSS("display", "grid");
    for (const [width, columns] of [[390, 1], [820, 2], [1280, 4]]) {
      await published.setViewportSize({ width, height: 900 });
      await expect.poll(() => portable.evaluate(el => getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length)).toBe(columns);
      await expect(portable.locator(":scope > [data-grid-cell]")).toHaveCount(12);
      await expect(portable.locator("[data-studiora]")).toHaveCount(0);
    }
  } finally {
    await visitor.close();
  }
});

test("keyboard and pointer dimensions preview only; authored overflow merges safely and can be undone", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/");
  await createProject(page, "Grid authored cells");
  await page.getByRole("tab", { name: "Container", exact: true }).click();
  const command = page.locator('[data-command="container-add"]');
  const picker = page.getByRole("dialog", { name: "Add container", exact: true });
  await command.click();
  await picker.getByRole("button", { name: "Grid", exact: true }).press("Enter");
  const matrix = picker.getByRole("grid");
  const first = matrix.getByRole("gridcell", { name: "1 columns, 1 rows", exact: true });
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(matrix.getByRole("gridcell", { name: "2 columns, 2 rows", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(picker.getByRole("spinbutton", { name: "Rows", exact: true })).toHaveValue("2");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const grid = canvas.locator("[data-studiora-grid]");
  await expect(grid).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await command.click();
  await picker.getByRole("button", { name: "Grid", exact: true }).click();
  const start = (await first.boundingBox())!;
  const target = (await matrix.getByRole("gridcell", { name: "3 columns, 2 rows", exact: true }).boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(picker.getByRole("spinbutton", { name: "Columns", exact: true })).toHaveValue("3");
  await expect(picker.getByRole("spinbutton", { name: "Rows", exact: true })).toHaveValue("2");
  await expect(grid).toHaveCount(0);
  await picker.getByRole("button", { name: "Insert grid" }).click();
  const cells = grid.locator(":scope > [data-grid-cell]");
  await expect(cells).toHaveCount(6);
  const positions = await cells.evaluateAll(items => items.map(el => [el.getBoundingClientRect().x, el.getBoundingClientRect().y]));
  expect(positions[1][0]).toBeGreaterThan(positions[0][0]);
  expect(positions[3][1]).toBeGreaterThan(positions[0][1]);
  await cells.last().click();
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-heading"]').click();
  await expect(cells.last().getByRole("heading", { name: "Heading", exact: true })).toBeVisible();
  const outline = page.getByRole("complementary", { name: "Outline" });
  await outline.getByRole("button", { name: "Grid", exact: true }).click();
  const inspector = page.locator("aside.inspector");
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  const dimensions = inspector.getByRole("group", { name: "Grid dimensions" });
  await dimensions.getByRole("spinbutton", { name: "Columns" }).fill("1");
  await dimensions.getByRole("spinbutton", { name: "Rows" }).fill("1");
  await dimensions.getByRole("button", { name: "Resize grid" }).click();
  await dimensions.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(cells).toHaveCount(6);
  await dimensions.getByRole("spinbutton", { name: "Columns" }).fill("1");
  await dimensions.getByRole("spinbutton", { name: "Rows" }).fill("1");
  await dimensions.getByRole("button", { name: "Resize grid" }).click();
  await dimensions.getByRole("button", { name: "Merge retained content" }).click();
  await expect(cells).toHaveCount(1);
  await expect(cells.first().getByRole("heading", { name: "Heading", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(cells).toHaveCount(6);
  await expect(cells.last().getByRole("heading", { name: "Heading", exact: true })).toBeVisible();
});

test("French Grid picker is navigable and cancels at three ribbon widths", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Grille au clavier");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();
  const tab = page.getByRole("tab", { name: "Conteneur", exact: true });
  const command = page.locator('[data-command="container-add"]');
  const picker = page.getByRole("dialog", { name: "Ajouter un conteneur", exact: true });
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  for (const width of [1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await tab.press("Enter");
    if (!await command.isVisible()) {
      const group = page.getByRole("button", { name: "Conteneurs de mise en page", exact: true });
      if (!await group.isVisible()) await page.getByRole("button", { name: "Autres groupes", exact: true }).press("Enter");
      await group.press("Enter");
    }
    await command.press("Enter");
    await picker.getByRole("button", { name: "Grille", exact: true }).press("Enter");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(picker.getByRole("spinbutton", { name: "Colonnes", exact: true })).toHaveValue("2");
    await expect(picker.getByRole("spinbutton", { name: "Rangées", exact: true })).toHaveValue("2");
    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await expect(canvas.locator("[data-studiora-grid]")).toHaveCount(0);
  }
});
