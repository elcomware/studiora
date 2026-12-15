import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("two F6 presses reach the editable canvas and Shift-F6 returns to the outline", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Keyboard workspace");
  const outline = page.getByRole("complementary", { name: "Outline" });
  const file = page.getByRole("button", { name: "File", exact: true });
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" })).toBeVisible();
  await file.focus();
  await page.keyboard.press("F6");
  await expect(outline.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("F6");
  // The host active element is the iframe even when Chromium has focused
  // the document inside it and does not match the iframe against :focus.
  await expect.poll(() => page.evaluate(() =>
    document.activeElement?.matches("iframe.canvas, .canvas-input-plane"),
  )).toBe(true);
  await page.keyboard.press("Shift+F6");
  await expect(outline.locator(":focus")).toHaveCount(1);
});
