import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withDesigns } from "./fixtures/designs";
import { clickRibbonCommand } from "./fixtures/ribbon";

test.use({ actionTimeout: 8_000 });

test.beforeEach(({ page }) => withDesigns(page));

test("pricing compares two to five plans against one shared feature row", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await createProject(page, "Pricing comparison fixture");
  let saves = 0;
  page.on("request", req => {
    if (req.method() === "POST" && new URL(req.url()).pathname.endsWith("/call/2022586983")) saves++;
  });
  const toolbar = page.getByRole("tab", { name: "Components", exact: true });
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  const preview = dialog.frameLocator("iframe.template-preview-frame");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const section = canvas.locator(".section-category-pricing");

  await toolbar.click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  await dialog.getByRole("combobox", { name: "Category", exact: true }).selectOption("pricing");
  const insert = dialog.getByRole("button", { name: "Insert section", exact: true });
  await expect(insert).toBeInViewport({ ratio: 1 });
  await expect(dialog.locator("footer").getByRole("button", { name: "Insert section", exact: true })).toBeVisible();
  await expect(dialog).not.toContainText("Changes apply to the canvas and save automatically.");
  await expect(dialog).not.toContainText("All changes saved");
  const count = dialog.getByRole("combobox", { name: "Number of plans", exact: true });
  await expect(count.getByRole("option")).toHaveCount(4);
  await expect(count.getByRole("option", { name: "6", exact: true })).toHaveCount(0);
  const previewTable = preview.getByRole("table", { name: "Compare plans", exact: true });
  const feature = previewTable.getByRole("row", { name: /Shared feature/ });

  await count.selectOption("2");
  await expect(previewTable.getByRole("columnheader", { name: /^Plan [1-5]$/ })).toHaveCount(2);
  await expect(feature).toHaveCount(1);
  await expect(feature.getByRole("cell")).toHaveCount(2);
  await count.press("End");
  await expect(count).toHaveValue("5");
  await expect(previewTable.getByRole("columnheader", { name: /^Plan [1-5]$/ })).toHaveCount(5);
  await expect(feature).toHaveCount(1);
  await expect(feature.getByRole("cell")).toHaveCount(5);
  await expect(section).toHaveCount(0);
  expect(saves).toBe(0);

  await dialog.getByRole("button", { name: "Insert section", exact: true }).click();
  const placed = section.getByRole("table", { name: "Compare plans", exact: true });
  await expect(placed.getByRole("columnheader", { name: /^Plan [1-5]$/ })).toHaveCount(5);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  expect(saves).toBe(1);
  await page.reload();
  await expect(placed.getByRole("columnheader", { name: /^Plan [1-5]$/ })).toHaveCount(5);
  const shared = placed.getByRole("row", { name: /Shared feature/ });
  await expect(shared.getByRole("rowheader", { name: "Shared feature", exact: true })).toHaveCount(1);
  await expect(shared.getByRole("cell")).toHaveCount(5);
});

test("reorders shared features and retains plan checks and billing copy after reopening", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await createProject(page, "Authored pricing fixture");
  const ribbon = page.getByRole("tab", { name: "Components", exact: true });
  await ribbon.click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  await dialog.getByRole("combobox", { name: "Category", exact: true }).selectOption("pricing");
  await dialog.getByRole("button", { name: "Add feature", exact: true }).click();
  await dialog.getByRole("textbox", { name: "Feature 1", exact: true }).fill("Storage");
  await dialog.getByRole("textbox", { name: "Feature 2", exact: true }).fill("Priority support");
  const plan1 = dialog.getByRole("group", { name: "Plan 1", exact: true });
  const plan2 = dialog.getByRole("group", { name: "Plan 2", exact: true });
  await plan1.getByRole("textbox", { name: "Monthly price", exact: true }).fill("10 €");
  await plan1.getByRole("textbox", { name: "Yearly price", exact: true }).fill("100 €");
  await plan1.getByRole("checkbox", { name: "Storage", exact: true }).check();
  await plan2.getByRole("checkbox", { name: "Priority support", exact: true }).check();
  await dialog.getByRole("combobox", { name: "Highlighted plan", exact: true }).selectOption("plan-2");
  await dialog.getByRole("button", { name: "Move feature 2 up", exact: true }).click();
  const preview = dialog.frameLocator("iframe.template-preview-frame");
  await expect(preview.getByRole("rowheader", { name: "Monthly", exact: true })).toBeVisible();
  const monthly = preview.getByRole("radio", { name: "Monthly", exact: true });
  await monthly.press("ArrowRight");
  await expect(preview.getByRole("radio", { name: "Yearly", exact: true })).toBeChecked();
  await expect(preview.getByRole("cell", { name: "100 €", exact: true })).toBeVisible();
  await expect(preview.getByRole("cell", { name: "10 €", exact: true })).toHaveCount(0);
  const scope = preview.getByRole("table", { name: "Compare plans", exact: true });
  await expect(scope.getByRole("columnheader", { name: "Plan 2 (Recommended)", exact: true })).toBeVisible();
  const priority = scope.getByRole("row", { name: /Priority support/ });
  await expect(priority.getByRole("cell").nth(0)).toHaveText("Not included");
  await expect(priority.getByRole("cell").nth(1)).toHaveText("Included");
  await preview.locator("body").evaluate(el => el.ownerDocument.querySelectorAll("style,link[rel='stylesheet']").forEach(sheet => sheet.remove()));
  await expect(preview.getByRole("radio", { name: "Monthly", exact: true })).toHaveCount(0);
  await expect(preview.getByRole("rowheader", { name: "Monthly", exact: true })).toBeVisible();
  await expect(preview.getByRole("rowheader", { name: "Yearly", exact: true })).toBeVisible();

  await dialog.getByRole("checkbox", { name: "I reviewed the comparison text", exact: true }).check();
  await dialog.getByRole("button", { name: "Insert section", exact: true }).click();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const comparison = canvas.getByRole("table", { name: "Compare plans", exact: true });
  await expect(comparison.getByRole("row", { name: /Priority support/ }).getByRole("cell").nth(1)).toHaveText("Included");
  await canvas.getByRole("heading", { name: "Test prices", exact: true }).click();
  await ribbon.click();
  await clickRibbonCommand(page, "section-arrangement", "Ready-made sections");
  await expect(dialog.getByRole("textbox", { name: "Feature 1", exact: true })).toHaveValue("Priority support");
  await expect(dialog.getByRole("group", { name: "Plan 1", exact: true }).getByRole("textbox", { name: "Yearly price", exact: true })).toHaveValue("100 €");
  await expect(dialog.getByRole("checkbox", { name: "I reviewed the comparison text", exact: true })).toBeChecked();
  await dialog.getByRole("group", { name: "Plan 1", exact: true }).getByRole("textbox", { name: "Yearly price", exact: true }).fill("120 €");
  await dialog.getByRole("button", { name: "Apply arrangement", exact: true }).click();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(comparison.locator(".pricing-yearly").getByText("120 €", { exact: true })).toHaveCount(1);
});
