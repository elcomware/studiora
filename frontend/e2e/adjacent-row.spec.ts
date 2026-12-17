import { expect, test, type Locator, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

async function chooseRow(page: Page, row: Locator) {
  await row.scrollIntoViewIfNeeded();
  const bounds = (await row.boundingBox())!;
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + Math.min(10, bounds.height / 2));
}

test("adds rows beside the selected row in one named stack and preserves the export", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Adjacent rows");
  const canvas = page.frameLocator("iframe.canvas");
  const directRow = canvas.locator(".content > .columns").filter({ hasText: "What we do" });
  await expect(directRow).toHaveCount(1);
  const before = await directRow.evaluate(el => Math.round(el.getBoundingClientRect().width));
  const columnCount = await directRow.locator(":scope > .column").count();
  expect(columnCount).toBeGreaterThan(0);
  await chooseRow(page, directRow);
  const host = page.locator(".canvas-input-plane");
  if (await host.count()) await host.focus();
  else await page.locator("iframe.canvas").focus();
  await page.keyboard.press("Shift+F10");
  const menu = page.getByRole("menu", { name: "Element actions" });
  const rowBelow = menu.getByRole("menuitem", { name: "Add row below", exact: true });
  await expect(rowBelow).toBeVisible();
  await rowBelow.focus();
  await page.keyboard.press("Enter");

  const stack = canvas.locator(".content > .group").filter({ hasText: "What we do" });
  const rows = stack.locator(":scope > .columns");
  await expect(rows).toHaveCount(2);
  await expect(rows.first().getByRole("heading", { name: "What we do", exact: true })).toBeVisible();
  await expect(rows.nth(1)).toHaveAttribute("data-studiora-selected", "");
  expect(await rows.first().evaluate(el => Math.round(el.getBoundingClientRect().width))).toBe(before);
  await expect(rows.nth(1).locator(":scope > .column")).toHaveCount(columnCount);
  await expect(rows.nth(1)).toHaveText(/^\s*$/);

  const undo = page.getByRole("button", { name: "Undo", exact: true }).first();
  await undo.click();
  await expect(directRow).toHaveCount(1);
  await expect(stack).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect(rows).toHaveCount(2);

  await chooseRow(page, rows.first());
  await page.getByRole("tab", { name: "Container", exact: true }).click();
  await page.locator('[data-command="row-add-above"]').click();
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toHaveAttribute("data-studiora-selected", "");
  await expect(rows.nth(1).getByRole("heading", { name: "What we do", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stack of rows", exact: true }).first()).toBeVisible();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(rows).toHaveCount(3);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exported = page.getByRole("dialog", { name: "Export as…", exact: true });
  await exported.getByRole("radio", { name: /^Static HTML/ }).check();
  await exported.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exported.locator("code", { hasText: "adjacent-rows-html-site-0.1.0.zip" })).toBeVisible();
  const visitorContext = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const visitor = await visitorContext.newPage();
    await visitor.goto("/__e2e__/adjacent-row-export/");
    const published = visitor.locator(".content > .group").filter({ hasText: "What we do" });
    for (const [width, flow] of [[390, "column"], [1280, "row"]] as const) {
      await visitor.setViewportSize({ width, height: 900 });
      const native = published.locator(":scope > .columns");
      await expect(published).toHaveCSS("flex-direction", "column");
      await expect(native).toHaveCount(3);
      await expect(native.nth(1)).toHaveCSS("flex-direction", flow);
      await expect(native.nth(1).getByRole("heading", { name: "What we do", exact: true })).toBeVisible();
    }
    await expect(visitor.locator("[data-studiora]")).toHaveCount(0);
  } finally {
    await visitorContext.close();
  }
});

test("adding a row preserves authored wide and full widths across breakpoints", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Preserve row width");
  const canvas = page.frameLocator("iframe.canvas");
  const row = canvas.locator(".content > .columns").filter({ hasText: "What we do" });
  await expect(row).toHaveCount(1);
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  for (const mode of ["wide", "full"] as const) {
    // Selecting the native row itself exposes its Container width property.
    await row.evaluate(el => (el as HTMLElement).click());
    await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
    await inspector.getByLabel("Container width", { exact: true }).selectOption(mode);
    await expect(row).toHaveClass(new RegExp(`studiora-width-${mode}`));
    const width = await row.evaluate(el => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(720);
    await page.getByRole("tab", { name: "Container", exact: true }).click();
    await page.locator('[data-command="row-add-below"]').click({ timeout: 6000 });
    const wrapper = canvas.locator(`.content > .group.studiora-width-${mode}`).filter({ hasText: "What we do" });
    const original = wrapper.locator(`:scope > .columns.studiora-width-${mode}`);
    await expect(wrapper).toHaveCount(1);
    await expect(wrapper.locator(":scope > .columns")).toHaveCount(2);
    expect(await original.evaluate(el => el.getBoundingClientRect().width)).toBe(width);
    await page.locator(".device-tabs").getByRole("button", { name: "Mobile", exact: true }).click();
    await expect.poll(() => original.evaluate(el => ({
      width: Math.round(el.getBoundingClientRect().width),
      viewport: el.ownerDocument.documentElement.clientWidth,
      overflow: el.ownerDocument.documentElement.scrollWidth,
    }))).toEqual({ width: 390, viewport: 390, overflow: 390 });
    await page.locator(".device-tabs").getByRole("button", { name: "Desktop", exact: true }).click();
    await expect.poll(() => original.evaluate(el => el.getBoundingClientRect().width)).toBe(width);
    await page.getByRole("button", { name: "Undo", exact: true }).first().click();
    await expect(row).toHaveCount(1);
    await expect(wrapper).toHaveCount(0);
  }
});

test("distinguishes page-edge Full width from nested Fill parent", async ({page}) => {
  await page.setViewportSize({width:1600,height:980});
  await page.goto("/");
  await createProject(page,"Width feedback check");
  const canvas=page.frameLocator("iframe.canvas");
  const width=page.getByRole("complementary",{name:"Inspector"}).getByLabel("Container width",{exact:true});
  const row=canvas.locator(".content > .columns").filter({hasText:"What we do"});
  await expect(row).toHaveCount(1);
  await row.evaluate(el=>(el as HTMLElement).click());
  await page.getByRole("complementary",{name:"Inspector"}).getByRole("tab",{name:"Layout",exact:true}).click();
  await expect(width.locator('option[value="full"]')).toHaveText("Full width");
  await width.selectOption("full");
  await expect(row).toHaveClass(/studiora-width-full/);
  const rootSize = await row.evaluate(el => ({ width: Math.round(el.getBoundingClientRect().width), viewport: el.ownerDocument.documentElement.clientWidth }));
  expect(rootSize.width).toBe(rootSize.viewport);


  await page.getByRole("tab",{name:"Container",exact:true}).click();
  await page.locator('[data-command="row-add-below"]').click();
  const wrap=canvas.locator(".content > .group.studiora-width-full").filter({hasText:"What we do"});
  const nested=wrap.locator(":scope > .columns.studiora-width-full");
  await expect(nested).toHaveCount(1);
  await wrap.evaluate(el=>(el as HTMLElement).click());
  await page.getByRole("complementary",{name:"Inspector"}).getByRole("tab",{name:"Layout",exact:true}).click();
  await width.selectOption("content");
  const boxed=canvas.locator(".content > .group.studiora-width-content").filter({hasText:"What we do"});
  await expect(boxed).toHaveCount(1);
  const nestedFull = boxed.locator(":scope > .columns.studiora-width-full");
  await nestedFull.evaluate(el => (el as HTMLElement).click());
  await page.getByRole("complementary",{name:"Inspector"}).getByRole("tab",{name:"Layout",exact:true}).click();
  await expect(width.locator('option[value="full"]')).toHaveText("Fill parent", { timeout: 2000 });
  await expect(width).toHaveAccessibleDescription(/outermost container.*full width/i);
  const props = await nestedFull.evaluate(el=>({child:Math.round(el.getBoundingClientRect().width),parent:Math.round(el.parentElement!.getBoundingClientRect().width),viewport:el.ownerDocument.documentElement.clientWidth,scrollWidth:el.ownerDocument.documentElement.scrollWidth}));
  expect(props.child).toBe(props.parent);
  expect(props.scrollWidth).toBe(props.viewport);
  expect(props.child).toBeLessThan(props.viewport);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  const frenchWidth = page.locator(".inspector select").filter({ has: page.locator('option[value="full"]') });
  await expect(frenchWidth.locator('option[value="full"]')).toHaveText("Remplir le parent");
  await expect(frenchWidth).toHaveValue("full");
  await expect(frenchWidth).toHaveAccessibleDescription(/conteneur extérieur.*Pleine largeur/i);
});
