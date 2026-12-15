import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("File replaces the workspace, keeps commands available, and returns focus", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Northstar Arts");
  await page.goto("/");
  await createProject(page, "Backstage Bakery");
  const trigger = page.getByRole("button", { name: "File", exact: true });
  await trigger.click();

  const file = page.getByRole("dialog", { name: "File" });
  await expect(file.getByRole("button", { name: "Back", exact: true })).toBeFocused();
  await expect(file.getByRole("region", { name: "Recent projects" })).toBeVisible();
  await expect(file.getByRole("button", { name: "New project", exact: true })).toBeVisible();
  await expect(file.getByRole("button", { name: "Open project", exact: true })).toBeVisible();

  for (const width of [1280, 720, 420]) {
    await page.setViewportSize({ width, height: 750 });
    expect(await file.boundingBox()).toMatchObject({ x: 0, y: 0, width, height: 750 });
    expect(await file.evaluate((element) => element.scrollWidth)).toBe(width);
  }

  await file.getByRole("menuitem", { name: "Project info" }).focus();
  await expect(file.getByRole("region", { name: "Recent projects" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(file.getByRole("region", { name: "Project info" })).toContainText("Backstage Bakery");
  await page.keyboard.press("Escape");
  await expect(file).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await file.getByRole("menuitem", { name: /^History/ }).click();
  await expect(file.getByRole("region", { name: "History" })).toBeVisible();
  await file.getByRole("menuitem", { name: /^Preferences/ }).click();
  await expect(file).toHaveCount(0);
  const preferences = page.getByRole("dialog", { name: "Preferences" });
  await expect(preferences).toBeVisible();
  await preferences.getByRole("button", { name: "Close" }).click();
  await trigger.click();
  await file.getByRole("region", { name: "Recent projects" }).getByRole("menuitem", { name: /^Northstar Arts/ }).click();
  await expect(file).toHaveCount(0);
  await expect(page).toHaveURL(/northstar-arts/);
});
