import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("edits expandable content in the canvas but preserves the native published default", async ({ page, context }) => {
  await page.goto("/");
  await createProject(page, "Expandable Section");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await page.getByRole("button", { name: "Add Expandable section", exact: true }).click();
  const shell = page.locator("iframe.canvas");
  const canvas = shell.contentFrame();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const label = inspector.getByRole("textbox", { name: "Toggle label", exact: true });
  await label.fill("Delivery information");
  const details = canvas.locator("details").filter({ hasText: "Delivery information" });
  await expect(details).toHaveAttribute("open", "");
  await details.getByText("Add your expanded content here.").click();
  const content = inspector.getByRole("textbox", { name: "Text", exact: true });
  await content.fill("Ships in two days.");
  await expect(details.getByText("Ships in two days.")).toBeVisible();
  await details.locator("summary").click();
  const source = inspector.getByRole("button", { name: "View source" });
  await source.click();
  const html = await page.getByRole("textbox", { name: "Element HTML" }).inputValue();
  expect(html).toMatch(/<details[^>]*><summary>Delivery information<\/summary>/);
  expect(html).not.toMatch(/<details[^>]*\sopen[\s=>]/);
  await page.keyboard.press("Escape");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(details.getByText("Ships in two days.")).toBeVisible();
  await details.locator("summary").click();

  // Floating over the page, it covers other content only while it is edited.
  const body = details.getByText("Ships in two days.");
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByText("Positioning", { exact: true }).click();
  await inspector.getByLabel("Position", { exact: true }).selectOption("absolute");
  await expect(details).toHaveCSS("position", "absolute");
  await expect(body).toBeVisible();
  await canvas.locator("h1").first().click();
  await expect(body).toBeHidden();
  await details.locator("summary").click();
  await body.click();
  await expect(body).toHaveAttribute("data-studiora-selected", "");
  await expect(body).toBeVisible();
  await details.locator("summary").click();
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByLabel("Position", { exact: true }).selectOption("");
  await canvas.locator("h1").first().click();
  await expect(body).toBeVisible();

  // So does content that floats below a label that stays in its place.
  await body.click();
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByLabel("Position", { exact: true }).selectOption("absolute");
  await expect(body).toHaveCSS("position", "absolute");
  await expect(body).toBeVisible();
  await canvas.locator("h1").first().click();
  await expect(body).toBeHidden();
  await details.locator("summary").click();
  await expect(body).toBeVisible();
  await body.click();
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByLabel("Position", { exact: true }).selectOption("");
  await canvas.locator("h1").first().click();
  await expect(body).toBeVisible();
  await details.locator("summary").click();
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await inspector.getByRole("combobox", { name: "Default state on the site" }).selectOption("true");
  await source.click();
  await expect(page.getByRole("textbox", { name: "Element HTML" })).toHaveValue(/<details[^>]*\sopen=/);

  // Exercise the actual saved HTML with no script or editor listeners.
  const isolated = await context.browser()!.newContext({ javaScriptEnabled: false });
  try {
    const visitor = await isolated.newPage();
    await visitor.setContent(html);
    const summary = visitor.locator("summary");
    await expect(visitor.getByText("Ships in two days.")).toBeHidden();
    await summary.focus();
    await summary.press("Enter");
    await expect(visitor.getByText("Ships in two days.")).toBeVisible();
    await summary.press("Space");
    await expect(visitor.getByText("Ships in two days.")).toBeHidden();
  } finally {
    await isolated.close();
  }
});
