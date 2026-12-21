import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("new pages show the resolved layout and keep the shared footer at the end", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "New page layout");
  const canvas = page.frameLocator("iframe.canvas");
  const sidebar = page.getByRole("complementary", { name: "Outline", exact: true });
  const create = async (title: string) => {
    await sidebar.getByRole("button", { name: "Add page", exact: true }).click();
    const prompt = page.locator("dialog.app-dialog[open]");
    await prompt.getByRole("textbox").fill(title);
    await prompt.getByRole("button", { name: "Add page", exact: true }).click();
    await expect(sidebar.getByRole("button", { name: title, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("heading", { name: title, exact: true })).toBeVisible();
  };
  const footerAtEnd = async () => {
    await expect.poll(() => canvas.locator("footer").evaluate((f) => {
      const root = f.ownerDocument.scrollingElement!;
      const bounds = f.getBoundingClientRect();
      return Math.abs(root.scrollHeight - bounds.bottom - root.scrollTop);
    })).toBeLessThanOrEqual(1);
  };
  await create("Services");
  for (const device of ["Desktop", "Tablet", "Mobile"]) {
    await page.getByRole("group", { name: "Canvas width" }).getByRole("button", { name: device, exact: true }).click();
    await footerAtEnd();
  }

  const openSettings = async () => {
    await page.getByRole("tab", { name: "Pages", exact: true }).click();
    await page.locator('[data-command="page-settings"]').click();
    return page.getByRole("dialog", { name: "Page settings" });
  };
  const settings = await openSettings();
  const layout = settings.getByLabel("Layout to use");
  await expect(layout).toHaveValue("");
  await expect(layout.locator("option:checked")).toHaveText("Use site default (Standard page)");
  await expect(settings.getByText("Layout in use: Standard page")).toBeVisible();
  await expect(layout.locator('option[value="index"]')).toHaveText("Site fallback");
  await expect(settings.getByLabel("Layout to use")).toHaveAccessibleDescription(/header and footer/);
  const explanation = settings.getByText(/The layout arranges the shared header and footer/);
  await expect(explanation).toBeHidden();
  const help = settings.getByRole("button", { name: "Layout help", exact: true });
  await help.press("Enter");
  await expect(help).toHaveAttribute("aria-expanded", "true");
  await expect(explanation).toBeVisible();
  await help.press("Escape");
  await expect(explanation).toBeHidden();
  await expect(help).toBeFocused();
  await expect(settings).toBeVisible();
  const copyHelp = settings.getByRole("button", { name: "Help with copying this layout" });
  await expect(copyHelp).toHaveAttribute("aria-expanded", "false");
  await copyHelp.press("Enter");
  await expect(copyHelp).toHaveAttribute("aria-expanded", "true");
  await copyHelp.press("Escape");
  await expect(copyHelp).toBeFocused();
  await expect(copyHelp).toHaveAttribute("aria-expanded", "false");
  await settings.getByRole("button", { name: "Make a copy for this page" }).click();
  await expect(layout).toHaveValue("layout-services");
  await expect(settings.getByText("Layout in use: Services layout")).toBeVisible();
  await expect(settings.getByText("All changes saved")).toBeVisible();
  await settings.getByRole("button", { name: "Close", exact: true }).click();
  await footerAtEnd();

  await create("Programs");
  await footerAtEnd();
  const other = await openSettings();
  await expect(other.getByLabel("Layout to use")).toHaveValue("");
  await expect(other.getByText("Layout in use: Standard page")).toBeVisible();
});
