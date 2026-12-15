import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("narrow ribbon groups stay reachable without sideways scrolling", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Compact ribbon");
  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  await page.setViewportSize({ width: 580, height: 800 });
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const tab = (name: string) => ribbon.getByRole("tab", { name, exact: true });
  await tab("Insert").click();
  const panel = page.locator("#ribbon-panel");
  const scrollX = (el: HTMLElement) => el.scrollWidth - el.clientWidth;
  expect(await panel.evaluate(scrollX)).toBeLessThanOrEqual(1);
  expect(await panel.locator(".ribbon-groups").evaluate(scrollX)).toBeLessThanOrEqual(1);
  const overflow = panel.getByRole("button", { name: "More groups", exact: true });
  await overflow.click();
  const popup = page.getByRole("region", { name: "More groups", exact: true });
  await popup.getByRole("button", { name: "Lists and tables", exact: true }).click();
  const list = page.getByRole("region", { name: "Lists and tables", exact: true });
  await expect(list.getByRole("button", { name: "Add Table", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popup).toBeVisible();
  await expect(popup.getByRole("button", { name: "Lists and tables", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(overflow).toBeFocused();
  await overflow.click();
  await expect(popup).toBeVisible();
  await tab("Insert").focus();
  await expect(popup).toBeHidden();

  await panel.getByRole("button", { name: "Text", exact: true }).click();
  const text = page.getByRole("region", { name: "Text", exact: true });
  await text.getByRole("button", { name: "Add Heading", exact: true }).click();
  await expect(canvas.getByRole("heading", { name: "Heading", exact: true })).toBeVisible();
  await expect(text).toBeHidden();

  await tab("Pages").click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(panel.locator('[data-command="page-settings"]')).toBeVisible();
  await tab("Posts").click();
  await expect(panel.locator('[data-command="post-templates"]')).toBeVisible();
});
