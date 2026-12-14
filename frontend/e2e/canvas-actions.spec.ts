import { expect, test } from "@playwright/test";

test("left-click selects and right-click opens block actions, without reloading", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Project name").fill("Canvas Actions");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("radio", { name: /^Simple business/ }).check();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Choose folder…" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Open Studio" }).click();

  const frame = page.locator("iframe.canvas");
  const canvas = frame.contentFrame();
  const heading = canvas.getByRole("heading", { name: "What we do" });
  await expect(heading).toBeVisible();
  await frame.evaluate((iframe: HTMLIFrameElement) => {
    Object.assign(iframe, { originalDocument: iframe.contentDocument });
  });
  const context = page.getByRole("menu", { name: "Element actions" });
  await heading.click();
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
  await expect(context).toHaveCount(0);
  await heading.click({ button: "right" });
  await expect(context).toBeVisible();
  await expect(context.getByRole("menuitem", { name: "Add near selected element" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(context.getByRole("menuitem", { name: "Delete selected element" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(context).toHaveCount(0);
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
  await page.keyboard.press("Shift+F10");
  await expect(context).toBeVisible();
  await page.keyboard.press("Escape");
  const remove = page.getByRole("button", { name: "Delete selected element" });
  await expect(remove).toBeVisible({ timeout: 3000 });
  const bounds = (await frame.boundingBox())!;
  const button = (await remove.boundingBox())!;
  expect(button.x).toBeGreaterThanOrEqual(bounds.x);
  expect(button.y).toBeGreaterThanOrEqual(bounds.y);
  expect(button.x + button.width).toBeLessThanOrEqual(bounds.x + bounds.width);
  expect(button.y + button.height).toBeLessThanOrEqual(bounds.y + bounds.height);

  const add = page.getByRole("button", { name: "Add near selected element" });
  await expect(add).toBeVisible();
  await heading.click({ button: "right" });
  await context.getByRole("menuitem", { name: "Add near selected element" }).click();
  const picker = page.getByRole("dialog", { name: "Add container" });
  await expect(picker).toBeVisible();
  await expect(picker.locator('[data-container-choice="group"]')).toBeEnabled();
  await picker.getByRole("button", { name: "Close", exact: true }).click();
  await expect(heading).toHaveAttribute("data-studiora-selected", "");

  const editor = page.getByRole("textbox", { name: "Text", exact: true });
  await editor.focus();
  await page.keyboard.press("End");
  await page.keyboard.press("Delete");
  await expect(heading).toHaveCount(1);

  await heading.click({ button: "right" });
  await context.getByRole("menuitem", { name: "Delete selected element" }).click();
  await expect(context).toHaveCount(0);
  await expect(heading).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(heading).toHaveCount(1);
  await heading.click();
  const columns = page.locator(".editor-page-structure").getByRole("button", { name: /^Columns(?: |$)/ }).first();
  await columns.click();
  await page.keyboard.press("Delete");
  const confirmation = page.getByRole("alertdialog", { name: /everything inside it/ });
  await expect(confirmation).toBeVisible();
  await confirmation.press("Escape");
  await expect(heading).toHaveCount(1);
  await heading.click();
  await page.keyboard.press("Delete");
  await expect(heading).toHaveCount(0);

  expect(await frame.evaluate((iframe: HTMLIFrameElement & { originalDocument?: Document }) =>
    iframe.originalDocument === iframe.contentDocument,
  )).toBe(true);
});
