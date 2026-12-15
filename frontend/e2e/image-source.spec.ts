import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

const png = Buffer.from("not a PNG");
const validPNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=", "base64");

test("a new image is not inserted until it has a source; both web and uploaded images save", async ({ page }) => {
  await page.route("https://example.com/studiora-image.png", route => route.fulfill({ contentType: "image/png", body: validPNG }));
  await page.goto("/");
  await createProject(page, "Image sources");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  const command = page.locator('[data-command="insert-image"]');
  const picker = page.getByRole("dialog", { name: "Add image" });
  const add = picker.getByRole("button", { name: "Insert image", exact: true });
  const canvas = page.frameLocator("iframe.canvas");

  await command.click();
  await expect(picker).toBeVisible({ timeout: 4000 });
  await expect(add).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.getByText("All changes saved")).toBeVisible();

  await command.click();
  await picker.getByRole("combobox", { name: "Image source" }).selectOption("__url");
  const input = picker.getByRole("textbox", { name: "Image web address" });
  await input.fill("https://");
  await input.press("ControlOrMeta+a");
  await input.press("Backspace");
  await expect(input).toBeFocused();
  await expect(add).toBeDisabled();
  await input.fill(" https://example.com/studiora-image.png ");
  await add.click();
  await expect(canvas.locator('img[src="https://example.com/studiora-image.png"]')).toHaveJSProperty("naturalWidth", 2);
  await expect(page.getByText("All changes saved")).toBeVisible();

  await command.click();
  await picker.getByLabel("Image files").setInputFiles({ name: "Broken.png", mimeType: "image/png", buffer: png });
  await expect(picker.getByRole("alert")).toContainText("Broken.png");
  await expect(add).toBeDisabled();
  await picker.getByLabel("Image files").setInputFiles({ name: "Working.png", mimeType: "image/png", buffer: validPNG });
  await expect(add).toBeEnabled();
  await add.click();
  await expect(canvas.locator('img[src$="/working.png"]')).toHaveJSProperty("naturalWidth", 2);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(canvas.locator('img[src$="/working.png"]')).toHaveJSProperty("naturalWidth", 2);
  await expect(canvas.locator('img[src="https://example.com/studiora-image.png"]')).toHaveJSProperty("naturalWidth", 2);
});

test("an existing image keeps its source while replacing the web address", async ({ page }) => {
  await page.route("https://example.com/old.png", route => route.fulfill({ contentType: "image/png", body: validPNG }));
  await page.route("https://example.com/new.png", route => route.fulfill({ contentType: "image/png", body: validPNG }));
  await page.goto("/");
  await createProject(page, "Replace image address");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-image"]').click();
  const picker = page.getByRole("dialog", { name: "Add image" });
  await picker.getByRole("combobox", { name: "Image source" }).selectOption("__url");
  await picker.getByRole("textbox", { name: "Image web address" }).fill("https://example.com/old.png");
  await picker.getByRole("button", { name: "Insert image", exact: true }).click();
  const canvas = page.frameLocator("iframe.canvas");
  const old = canvas.locator('img[src="https://example.com/old.png"]');
  await expect(old).toBeVisible();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const field = inspector.getByRole("textbox", { name: "Image web address" });
  await field.fill("");
  await expect(field).toBeFocused();
  await expect(old).toHaveJSProperty("naturalWidth", 2);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await field.fill("https://example.com/new.png");
  await expect(canvas.locator('img[src="https://example.com/new.png"]')).toHaveJSProperty("naturalWidth", 2);
  await expect(old).toHaveCount(0);
  await expect(page.getByText("All changes saved")).toBeVisible();
});
