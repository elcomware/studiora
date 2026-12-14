import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("opens semantic regions without editing and keeps insertion in the task tabs", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Contextual Ribbon");
  const canvas = page.frameLocator("iframe.canvas");
  const banner = canvas.getByRole("banner");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const tab = (name: string) => ribbon.getByRole("tab", { name, exact: true });
  await expect(banner).toBeVisible();
  await expect(tab("Elements")).toHaveCount(0);
  await expect(tab("Header")).toHaveCount(0);
  const headingCount = await banner.getByRole("heading").count();

  await tab("General").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab("Container")).toBeFocused();
  await expect(tab("Container")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-command="add-hero"]')).toBeVisible();

  await page.getByRole("button", { name: "Page regions", exact: true }).click();
  await page.locator('[data-command="region-open-header"]').click();
  await expect(tab("Header")).toHaveAttribute("aria-selected", "true");
  await expect(tab("Header")).toBeFocused();
  await expect(banner.getByRole("heading")).toHaveCount(headingCount);
  await expect(page.locator('[data-command="header-add-container"]')).toHaveCount(0);

  await tab("Container").click();
  await page.locator('[data-command="header-add-container"]').click();
  const picker = page.getByRole("dialog", { name: "Add container" });
  await picker.getByRole("button", { name: "Add stacked group" }).click();
  await expect(banner.locator('[data-studiora-selected].group')).toHaveCount(1);
  await tab("Content").click();
  await page.locator('[data-command="insert-heading"]').click();
  await expect(banner.getByRole("heading")).toHaveCount(headingCount + 1);

  await page.keyboard.press("Control+k");
  const search = page.getByRole("searchbox", { name: "Find a command" });
  await search.fill("Edit slideshow");
  await search.press("Enter");
  await expect(tab("Slideshow")).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("Control+F1");
  await tab("Regions").click();
  await page.locator('[data-command="region-open-slideshow"]').click();
  await expect(tab("Slideshow")).toHaveAttribute("aria-selected", "true");
  await page.locator('[data-command="open-slideshow-containers"]').click();
  await expect(tab("Container")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-command="insert-slideshow"]')).toBeVisible();
});
