import { expect, test } from "@playwright/test";

test("ribbon sets the Tablet breakpoint in French and inserts rows into the visible post template", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  const next = page.getByRole("button", { name: "Next" });
  await next.click();
  await page.getByLabel("Project name").fill("Ribbon Controls");
  await next.click();
  await next.click();
  await page.getByRole("radio", { name: /^Simple business/ }).check();
  await next.click();
  await page.getByRole("button", { name: "Choose folder…" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Open Studio" }).click();

  const canvas = page.frameLocator("iframe.canvas");
  await canvas.getByRole("heading", { name: "What we do" }).click();
  await page.keyboard.press("Control+c");
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("studiora.clipboard"))).toContain("What we do");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Content", exact: true }).click();
  // Page tools are separate and leave the folded Inspector alone.
  await page.locator('[data-command="fold-inspector"]').click();
  await expect(page.locator("#pg-template")).toHaveCount(0);
  await page.locator('[data-command="page-settings"]').click();
  const pageSettings = page.getByRole("dialog", { name: "Page settings" });
  await expect(pageSettings.locator("#pg-template")).toBeVisible();
  await expect(page.locator("aside.inspector")).toBeHidden();
  await pageSettings.getByRole("button", { name: "Close", exact: true }).click();
  await page.locator('[data-command="page-template"]').click();
  await expect(pageSettings.locator("#pg-template")).toBeFocused();
  await page.keyboard.press("Escape");

  await page.locator('[data-command="post-templates"]').click();
  await page.locator('[data-command="post-view-single"]').click();
  await expect(canvas.getByRole("heading", { name: "A new season starts here", level: 1 })).toBeVisible();
  await page.keyboard.press("Control+v");
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  const singleRows = canvas.locator('.columns[data-studiora^="template:single/"]');
  const prior = await singleRows.count();
  await page.locator('[data-command="rows"]').click();
  await expect(page.locator(".inspector #row-layout")).toBeFocused();
  await expect(singleRows).toHaveCount(prior + 1);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  await page.getByRole("tablist", { name: "Ruban" }).getByRole("tab", { name: "Mise en forme" }).click();
  const tablet = page.locator('.inspector [data-breakpoint="tablet"]');
  await expect(tablet).toBeHidden();
  await expect(tablet).toHaveAttribute("aria-pressed", "false");
  await page.locator('[data-command="box-devices"]').click();
  await expect(tablet).toBeVisible();
  await expect(tablet).toHaveAttribute("aria-pressed", "true");
});

test("ribbon dialogs keep the selected element and the inspector's fold state", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  const next = page.getByRole("button", { name: "Next" });
  await next.click();
  await page.getByLabel("Project name").fill("Studio Dialogs");
  await next.click();
  await next.click();
  await page.getByRole("radio", { name: /^Simple business/ }).check();
  await next.click();
  await page.getByRole("button", { name: "Choose folder…" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Open Studio" }).click();

  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" });
  await heading.click();
  const inspector = page.locator("aside.inspector");
  const selection = inspector.getByRole("heading", { name: "Heading" });
  await expect(selection).toBeVisible();
  await page.locator('[data-command="fold-inspector"]').click();
  await expect(inspector).toBeHidden();

  await page.getByRole("tab", { name: "Content", exact: true }).click();
  const templateCommand = page.locator('[data-command="page-template"]');
  await templateCommand.click();
  const settings = page.getByRole("dialog", { name: "Page settings" });
  await expect(settings).toBeVisible();
  await expect(settings.locator("#pg-template")).toBeFocused();
  await expect(inspector).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);
  await expect(templateCommand).toBeFocused();
  await page.locator('[data-command="unfold-inspector"]').click();
  await expect(selection).toBeVisible();

  await page.keyboard.press("Control+k");
  const finder = page.getByRole("searchbox", { name: "Find a command" });
  await finder.fill("Page settings");
  await finder.press("Enter");
  await expect(settings).toBeVisible();
  const title = settings.getByLabel("Title", { exact: true });
  const originalTitle = await title.inputValue();
  await title.fill("");
  await expect(settings.getByRole("status")).toContainText("Not saved: fix the problems");
  await expect(settings.getByRole("alert")).not.toBeEmpty();
  await title.fill(originalTitle);
  await expect(settings.getByRole("status")).toContainText("All changes saved");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Content", exact: true })).toBeFocused();

  await inspector.getByRole("tab", { name: "Appearance" }).click();
  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Editor" }).click();
  await page.locator('[data-command="inline-link"]').click();
  await expect(inspector.getByRole("tab", { name: "Content", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(inspector.getByLabel("Link address")).toBeVisible();


  await page.getByRole("tab", { name: "Menu", exact: true }).click();
  await page.locator('[data-command="menu-editor"]').click();
  const menu = page.getByRole("dialog", { name: "Menu items" });
  await menu.getByRole("button", { name: "+ New", exact: true }).click();
  const prompt = page.locator(".app-dialog");
  await expect(prompt.getByRole("textbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(prompt).toHaveCount(0);
  await expect(menu).toBeVisible();
  await menu.getByRole("button", { name: "Close", exact: true }).click();
  await expect(selection).toBeVisible();
});
