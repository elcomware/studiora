import axe from "axe-core";
import type { AxeResults } from "axe-core";
import { expect, test, type Page } from "@playwright/test";
import { clickRibbonCommand } from "./fixtures/ribbon";

async function audit(page: Page, state: string) {
  if (!await page.evaluate(() => "axe" in window)) await page.evaluate(axe.source);
  // Audit the authoring chrome. The visitor document is generated into a
  // separately sandboxed iframe, which the editor must not make scriptable.
  const violations = await page.evaluate(async () => {
    const runtime = (window as typeof window & {
      axe: { run: (context: { exclude: string[] }, options: { resultTypes: string[] }) => Promise<AxeResults> };
    }).axe;
    const result = await runtime.run({ exclude: ["iframe.canvas"] }, { resultTypes: ["violations"] });
    return result.violations.map(issue => ({
      rule: issue.id,
      nodes: issue.nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
    }));
  });
  expect.soft(violations, state).toEqual([]);
}

test("launcher, wizard, Studio, inspector and editor windows have no axe violations", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  const newProject = page.getByRole("button", { name: "New project", exact: true }).first();
  await expect(newProject).toBeVisible();
  await audit(page, "launcher");
  await newProject.click();
  await page.getByLabel("Project name", { exact: true }).fill("Accessible Studio");
  await page.getByText("Platform and starter", { exact: true }).click();
  await page.getByLabel("Starting point", { exact: true }).selectOption("simple");
  await audit(page, "wizard, including open platform and starter controls");
  await page.getByRole("button", { name: "Choose folder…", exact: true }).click();
  await page.getByRole("button", { name: "Create and open editor", exact: true }).click();
  const canvas = page.frameLocator("iframe.canvas");
  const heading = canvas.getByRole("heading", { name: "What we do", exact: true });
  await expect(heading).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Edit Accessible Studio" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "About", exact: true })).toHaveAccessibleDescription("Page Published");
  await audit(page, "Studio");
  await heading.click();
  await expect(page.getByRole("complementary", { name: "Inspector" })).toBeVisible();
  await audit(page, "Inspector with selected heading");

  await page.keyboard.press("Control+k");
  const finder = page.getByRole("searchbox", { name: "Find a command" });
  await expect(finder).toBeVisible();
  await audit(page, "command finder empty");
  await finder.fill("command that has no result here");
  await audit(page, "command finder without results");
  await finder.fill("Hero patterns");
  const results = page.getByRole("dialog", { name: "Find a command", exact: true });
  const activeOption = results.getByRole("option", { selected: true });
  await expect(activeOption).toBeVisible();
  await expect(finder).toHaveAttribute("aria-activedescendant", (await activeOption.getAttribute("id"))!);
  await audit(page, "command finder with results");
  await finder.press("Escape");
  await expect(finder).toBeHidden();

  const close = async (title: string) => {
    const dialog = page.getByRole("dialog", { name: title, exact: true });
    await expect(dialog).toBeVisible();
    await audit(page, title);
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(dialog).toBeHidden();
  };
  await page.getByRole("tab", { name: "General", exact: true }).click();
  await page.locator('[data-command="site-settings"]').click();
  await close("Website settings");

  await page.getByRole("tab", { name: "Pages", exact: true }).click();
  await page.locator('[data-command="page-settings"]').click();
  await close("Page settings");
  await page.locator('[data-command="templates-parts"]').click();
  await close("Templates and parts");
  await page.locator('[data-command="view-element-source"]').click();
  await close("Element source");

  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "hero-patterns", "Sections");
  await close("Hero patterns");

  await page.getByRole("group", { name: "Selected element actions" }).getByRole("button", { name: "Add near selected element" }).click();
  const containers = page.getByRole("dialog", { name: "Add container", exact: true });
  const gridChoice = containers.getByRole("button", { name: "Grid", exact: true });
  await expect(gridChoice).toHaveAccessibleDescription("Even rows and columns with a separate space for each item.");
  await audit(page, "Add container");
  await gridChoice.click();
  await expect(containers.getByRole("grid", { name: "Grid size", exact: true })).toBeVisible();
  await audit(page, "Grid dimensions picker");
  await containers.getByRole("button", { name: "Close", exact: true }).click();
  await expect(containers).toBeHidden();

  const file = page.getByRole("button", { name: "File", exact: true });
  await file.click();
  const menu = page.getByRole("dialog", { name: "File" });
  await expect(menu).toBeVisible();
  await audit(page, "File workspace");
  await menu.getByRole("menuitem", { name: /^Preferences/ }).click();
  await close("Preferences");
  await file.click();
  await menu.getByRole("menuitem", { name: /^History/ }).click();
  await expect(menu.getByRole("region", { name: "History" })).toBeVisible();
  await audit(page, "File history");
  await menu.getByRole("menuitem", { name: /^Export…/ }).click();
  await close("Export as…");

  await page.route("**/call/1838017786", route => route.fulfill({ json: {
    ok: true, preparation: { kind: "download" },
  } }));
  await page.getByRole("button", { name: "Live preview", exact: true }).click();
  const consent = page.getByRole("dialog", { name: "Download for live preview", exact: true });
  await expect(consent).toBeVisible();
  await audit(page, "live preview download decision");
  await consent.getByRole("button", { name: "Later", exact: true }).click();

  await page.getByRole("button", { name: "← Projects" }).click();
  await expect(page.getByRole("button", { name: "Open Studio", exact: true })).toBeVisible();
  await audit(page, "project overview");
});
