import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

const settle = (page: import("@playwright/test").Page) => page.evaluate(() =>
  new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
);

test("switching ribbon tabs never moves the editable canvas", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Stable ribbon geometry");
  const canvas = page.locator("iframe.canvas");
  const header = page.getByRole("tablist", { name: "Ribbon" });
  for (const width of [1366, 1024, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const tabs = header.getByRole("tab");
    const ids = await tabs.evaluateAll(elements => elements.map(element => element.id));
    expect(ids.length).toBeGreaterThan(4);
    const general = header.getByRole("tab", { name: "General", exact: true });
    await general.click();
    await expect(general).toHaveAttribute("aria-selected", "true");
    await settle(page);
    const baseline = (await canvas.boundingBox())!.y;
    for (const id of ids) {
      const tab = page.locator(`#${id}`);
      await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true");
      await settle(page);
      expect.soft((await canvas.boundingBox())!.y, `${id} at ${width}px`).toBe(baseline);
      const hiddenCommands = await page.locator("#ribbon-panel").evaluate(panel => {
        const boundary = panel.getBoundingClientRect().bottom;
        return [...panel.querySelectorAll(".ribbon-group .cmd, .ribbon-group h4, .ribbon-group-trigger")]
          .filter(item => item.getBoundingClientRect().bottom > boundary + 1)
          .map(item => item.textContent?.trim());
      });
      expect.soft(hiddenCommands, `clipped commands at ${id} and ${width}px`).toEqual([]);

    }
  }
});

test("opening a settings dialog keeps the save slot and canvas in the same place", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Save slot geometry");
  const ribbon = page.locator(".ribbon");
  const canvas = page.locator("iframe.canvas");
  for (const browser of [false, true]) {
    if (browser) {
      const id = [..."studiora/internal/presentation/desktop.API.Shell"]
        .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
      await page.route(`**/call/${id}`, route => route.fulfill({ json: { browser: true } }));
      await page.reload();
    }
    const quick = page.locator(".quickbar");
    const undo = quick.getByRole("button", { name: "Undo", exact: true });
    await page.getByRole("tab", { name: "General", exact: true }).click();
    await expect(quick.getByText("All changes saved")).toBeVisible();
    await settle(page);
    const original = (await undo.boundingBox())!;
    const y = (await canvas.boundingBox())!.y;
    await ribbon.locator('[data-command="site-settings"]').click();
    const dialog = page.getByRole("dialog", { name: "Website settings", exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("All changes saved")).toBeVisible();
    await settle(page);
    expect.soft((await undo.boundingBox())!.x, `Undo position, browser=${browser}`).toBe(original.x);
    expect.soft((await canvas.boundingBox())!.y, `Canvas position, browser=${browser}`).toBe(y);
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
  }
});

test("plugin projects still open their own workspace and export screen", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  await page.getByRole("radio", { name: "Plugin only", exact: true }).check();
  await page.getByLabel("Project name", { exact: true }).fill("Fast plugin workspace");
  await page.getByRole("button", { name: "Choose folder…", exact: true }).click();
  await page.getByRole("button", { name: "Create and open editor", exact: true }).click();
  await expect(page).toHaveURL(/\/\?studio=/);
  await expect(page.getByRole("heading", { name: "Plugin project", exact: true })).toBeVisible();
  await expect(page.locator(".studio.plugin .quickbar")).toContainText("Fast plugin workspace");
  await page.getByRole("button", { name: "Export as…", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Export as…", exact: true })).toBeVisible();
});

test("the Components tab stays compact and its shortened buttons keep their whole names", async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 900 });
  await page.goto("/");
  await createProject(page, "Compact components");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  const paste = page.getByRole("button", { name: "Paste cells from a spreadsheet", exact: true });
  await expect(paste).toHaveText("Paste cells");
  await expect(paste).toHaveAttribute("data-ribbon-tip", "Paste cells from a spreadsheet");
  expect((await page.locator('.ribbon-group[aria-label="Table"]').boundingBox())!.width).toBeLessThan(140);
  // Every group fits as it is: none folds into a drop-down.
  await expect(page.locator(".ribbon-groups .ribbon-group-trigger")).toHaveCount(0);
  // Speech control finds a button by the words on it, so its whole name must hold them.
  for (const tab of ["Elements", "Components", "View"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    const named = await page.locator(".ribbon-groups button[data-command][aria-label]").evaluateAll(buttons =>
      buttons.map(button => [button.getAttribute("aria-label")!.toLowerCase(), button.textContent!.trim().toLowerCase()]));
    expect(named.filter(([name, words]) => !name.includes(words)), tab).toEqual([]);
  }
});

test("a command that is on fills its icon, unlike one under the mouse, and keeps its size", async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 900 });
  await page.goto("/");
  await createProject(page, "Commands that are on");
  await page.getByRole("tab", { name: "View", exact: true }).click();
  const grid = page.locator('.ribbon-groups [data-command="view-grid"]');
  const look = () => grid.evaluate((button) => {
    const { width, height } = button.getBoundingClientRect();
    return { size: [width, height], box: getComputedStyle(button).backgroundColor, icon: getComputedStyle(button.querySelector(".icon")!).backgroundColor };
  });
  const clear = "rgba(0, 0, 0, 0)";
  const off = await look();
  expect(off).toMatchObject({ box: clear, icon: clear });
  await grid.hover();
  const hovered = await look();
  expect(hovered.icon).toBe(clear);
  expect(hovered.box).not.toBe(clear);
  await grid.click();
  await page.mouse.move(0, 0);
  await expect(grid).toHaveAttribute("aria-pressed", "true");
  const on = await look();
  expect(on).toMatchObject({ size: off.size, box: clear });
  expect(on.icon).not.toBe(clear);
});
