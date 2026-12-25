import { expect, type Page } from "@playwright/test";

export async function createProject(page: Page, name: string, starter = "simple") {
  await page.getByRole("button", { name: "New project" }).first().click();
  await page.getByLabel("Project name", { exact: true }).fill(name);
  await page.locator(`input[name="project-starter"][value="${starter}"]`).check();
  await page.getByRole("button", { name: "Choose folder…", exact: true }).click();
  await page.getByRole("button", { name: "Create and open editor", exact: true }).click();
  await expect(page).toHaveURL(/\/\?studio=/);
}
