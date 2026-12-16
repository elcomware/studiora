import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test.use({ actionTimeout: 8000 });

test("FAQ preview applies native single-answer behavior and keeps independent groups after reopening", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/");
  await createProject(page, "FAQ behavior");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  const sections = canvas.locator(".section-category-faq");
  async function open(mode: "single" | "multiple") {
    await page.getByRole("tab", { name: "Components", exact: true }).click();
    await page.locator('[data-command="section-library"]').click();
    await dialog.getByRole("combobox", { name: "Category", exact: true }).selectOption("faq");
    await dialog.getByRole("combobox", { name: "Answer behavior", exact: true }).selectOption(mode);
  }
  await open("single");
  const preview = dialog.locator("iframe.template-preview-frame");
  await expect(preview).toHaveAttribute("sandbox", "allow-same-origin");
  const answers = preview.contentFrame().locator("details");
  await expect(answers).toHaveCount(3);
  await expect(sections).toHaveCount(0);
  await answers.nth(0).locator("summary").press("Enter");
  await expect(answers.nth(0)).toHaveAttribute("open", "");
  await answers.nth(1).locator("summary").press("Enter");
  await expect(answers.nth(0)).not.toHaveAttribute("open", "");
  await expect(answers.nth(1)).toHaveAttribute("open", "");
  await expect(answers.nth(1).locator("summary")).toBeFocused();
  await dialog.getByRole("button", { name: "Insert section", exact: true }).click();
  await expect(sections).toHaveCount(1);

  await open("multiple");
  await expect(answers).toHaveCount(3);
  await expect(answers.nth(0)).not.toHaveAttribute("name");
  await answers.nth(0).locator("summary").click();
  await expect(answers.nth(0)).toHaveAttribute("open", "");
  await answers.nth(1).locator("summary").click();
  await expect(answers.nth(0)).toHaveAttribute("open", "");
  await expect(answers.nth(1)).toHaveAttribute("open", "");
  await dialog.getByRole("button", { name: "Insert section", exact: true }).click();
  await open("single");
  await dialog.getByRole("button", { name: "Insert section", exact: true }).click();
  await expect(sections).toHaveCount(3);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(sections).toHaveCount(3);
  const groupA = await sections.nth(0).locator("details").first().getAttribute("name");
  expect(groupA).toBeTruthy();
  await expect(sections.nth(0).locator("details").nth(1)).toHaveAttribute("name", groupA!);
  await expect(sections.nth(1).locator("details").first()).not.toHaveAttribute("name");
  const groupB = await sections.nth(2).locator("details").first().getAttribute("name");
  expect(groupB).toBeTruthy();
  expect(groupB).not.toBe(groupA);
});
