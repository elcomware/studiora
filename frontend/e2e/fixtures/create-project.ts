import { expect, type Page } from "@playwright/test";

export async function createProject(page: Page, name: string, starter = "simple") {
  await page.getByRole("button", { name: "New project" }).first().click();
  await page.getByLabel("Project name", { exact: true }).fill(name);
  if (starter !== "blank") {
    await page.getByText("Platform and starter", { exact: true }).click();
    await page.getByLabel("Starting point", { exact: true }).selectOption(starter);
  }
  await page.getByRole("button", { name: "Choose folder…", exact: true }).click();
  await page.getByRole("button", { name: "Create and open editor", exact: true }).click();
  await expect(page).toHaveURL(/\/\?studio=/);
}
