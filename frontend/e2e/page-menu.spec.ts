import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("connects a published page to a submenu from Page settings", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Page Navigation");
  await page.locator(".editor-outline-pages").getByRole("button", { name: "Add page", exact: true }).click();
  const newPage = page.locator("dialog.app-dialog[open]");
  await newPage.getByRole("textbox").fill("Projects");
  await newPage.getByRole("button", { name: "Add page", exact: true }).click();

  const openSettings = async () => {
    await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Content", exact: true }).click();
    await page.locator('[data-command="page-settings"]').click();
    return page.getByRole("dialog", { name: "Page settings" });
  };
  let settings = await openSettings();
  await expect(settings.getByText("Publish this page before adding it to a menu.")).toBeVisible();
  await expect(settings.getByRole("button", { name: "Add to menu" })).toHaveCount(0);
  await settings.getByLabel("Status", { exact: true }).selectOption("publish");
  await settings.getByRole("combobox", { name: "Choose menu" }).selectOption("main");
  await settings.getByRole("combobox", { name: "Place under" }).selectOption({ label: "About" });
  await settings.getByRole("button", { name: "Add to menu", exact: true }).click();
  await expect(settings.getByText("About › Projects", { exact: true })).toBeVisible();
  await expect(settings.getByText(/already in this menu/)).toBeVisible();
  await expect(settings.getByRole("button", { name: "Add to menu" })).toHaveCount(0);
  await expect(settings.getByText("All changes saved")).toBeVisible();
  await settings.getByRole("button", { name: "Close", exact: true }).click();

  const canvas = page.frameLocator("iframe.canvas");
  const submenu = canvas.getByRole("banner").locator(".menu-bar > ul > li").filter({ hasText: /^About/ });
  await submenu.hover();
  await expect(submenu.getByRole("link", { name: "Projects", exact: true })).toBeVisible();
  await expect(submenu.getByRole("link", { name: "Projects", exact: true })).toHaveAttribute("href", /projects\/?$/);

  await page.reload();
  await page.locator(".editor-outline-pages").getByRole("button", { name: "Projects", exact: true }).click();
  settings = await openSettings();
  await expect(settings.getByText("About › Projects", { exact: true })).toBeVisible();
});
