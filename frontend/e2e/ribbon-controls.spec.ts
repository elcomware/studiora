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

  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Content", exact: true }).click();
  await page.locator('[data-command="post-templates"]').click();
  await page.locator('[data-command="post-view-single"]').click();
  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.getByRole("heading", { name: "A new season starts here", level: 1 })).toBeVisible();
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
  await expect(tablet).toHaveAttribute("aria-pressed", "false");
  await page.locator('[data-command="box-devices"]').click();
  await expect(tablet).toHaveAttribute("aria-pressed", "true");
});
