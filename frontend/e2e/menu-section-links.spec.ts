import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("a shared menu remembers the page of a section even when two pages use the same anchor", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Section navigation");
  const outline = page.locator(".editor-outline-pages");
  const canvas = page.frameLocator("iframe.canvas");
  for (const [title, content] of [["Home", "What we do"], ["About", "Tell your story."]]) {
    await outline.getByRole("button", { name: title, exact: true }).click();
    await canvas.getByText(content, { exact: true }).click();
    await page.getByRole("tab", { name: "Format", exact: true }).click();
    await page.locator('[data-command="anchor"]').click();
    await page.locator("#f-anchor").fill("story");
    await expect(page.getByText("All changes saved")).toBeVisible();
    await expect(canvas.locator('#story').filter({ hasText: content })).toBeVisible();
  }

  await outline.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("tab", { name: "Menu", exact: true }).click();
  await page.locator('[data-command="menu-editor"]').click();
  const dialog = page.getByRole("dialog", { name: "Menu items" });
  await dialog.getByRole("button", { name: "About", exact: true }).click();
  await dialog.getByRole("button", { name: "Add submenu link: About" }).click();
  await dialog.getByRole("combobox", { name: /New link/ }).selectOption({ label: "Section: #story (About)" });
  await dialog.getByRole("textbox", { name: "Label of New link", exact: true }).fill("Our story");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  const submenu = canvas.locator(".menu-bar > ul > li").filter({ hasText: /^About/ });
  await submenu.hover();
  await expect(submenu.getByRole("link", { name: "Our story", exact: true })).toHaveAttribute("href", "about/#story");
  const path = (await page.locator("iframe.canvas").getAttribute("src"))!.replace(/\.studiora-canvas\.html$/, "");
  const preview = await page.context().newPage();
  await preview.goto(path);
  await preview.locator(".menu-bar > ul > li").filter({ hasText: /^About/ }).hover();
  await preview.getByRole("link", { name: "Our story", exact: true }).click();
  await expect(preview).toHaveURL(/\/about\/#story$/);
  await expect(preview.locator("#story")).toHaveText("Tell your story.");
  await preview.close();

  await page.reload();
  await page.getByRole("tab", { name: "Menu", exact: true }).click();
  await page.locator('[data-command="menu-editor"]').click();
  await dialog.getByRole("searchbox", { name: "Find a link" }).fill("Our story");
  await dialog.getByRole("button", { name: "Our story", exact: true }).click();
  await expect(dialog.getByRole("combobox", { name: /Our story/ }).locator("option:checked")).toHaveText("Section: #story (About)");
});
