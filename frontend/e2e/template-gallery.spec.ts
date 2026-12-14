import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("previews real content in optional layouts and copies one only to the current page", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Template gallery preview");
  const live = page.locator("iframe.canvas:not(.template-preview-frame)");
  const canvas = live.contentFrame();
  const contentHeading = canvas.getByRole("heading", { name: "What we do" });
  await expect(contentHeading).toBeVisible();
  const originalTitleCount = await canvas.getByRole("heading", { name: "Home", level: 1 }).count();
  const mainWidth = await canvas.getByRole("main").evaluate((el) => getComputedStyle(el).maxWidth);
  await live.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforeGallery: el.contentDocument }));

  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Content", exact: true }).click();
  await page.locator('[data-command="template-gallery"]').click();
  const gallery = page.getByRole("dialog", { name: "Template gallery" });
  await expect(gallery.getByText("Previewing does not change the page.", { exact: false })).toBeVisible();
  await gallery.getByRole("radio", { name: "Editorial page", exact: true }).check();
  await expect(gallery.getByText("Layout sketch", { exact: false }).first()).toBeVisible();
  await gallery.getByRole("button", { name: "Preview actual page", exact: true }).click();
  const preview = gallery.frameLocator(".template-preview-frame");
  await expect(preview.getByRole("heading", { name: "What we do" })).toBeVisible();
  await expect(preview.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  await expect(preview.getByRole("main")).toHaveCount(1);
  await expect(preview.locator('main > .group[data-studiora^="template:"]').first()).toHaveCSS("max-width", "736px");
  await expect(canvas.getByRole("heading", { name: "Home", level: 1 })).toHaveCount(originalTitleCount);
  await expect(canvas.getByRole("main")).toHaveCSS("max-width", mainWidth);
  await gallery.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(gallery.locator(".template-preview-frame")).toHaveCSS("width", "390px");

  await gallery.getByRole("radio", { name: "Page with sidebar", exact: true }).check();
  await expect(preview.getByRole("complementary", { name: "Sidebar", exact: true })).toBeVisible();
  await expect(canvas.locator("aside.sidebar")).toHaveCount(0);
  await gallery.getByRole("button", { name: "Back to sketch", exact: true }).click();
  await expect(gallery.locator(".template-preview-frame")).toHaveCount(0);
  await gallery.getByRole("button", { name: "Copy layout to this page", exact: true }).click();
  await expect(gallery).toBeHidden();
  await expect(canvas.getByRole("complementary", { name: "Sidebar", exact: true })).toBeVisible();
  await expect(contentHeading).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await live.evaluate((el: HTMLIFrameElement & { beforeGallery?: Document }) =>
    el.beforeGallery === el.contentDocument)).toBe(true);

  const outline = page.getByRole("complementary", { name: "Outline", exact: true });
  await outline.getByRole("button", { name: "About", exact: true }).click();
  await expect(canvas.locator("aside.sidebar")).toHaveCount(0);
  await outline.getByRole("button", { name: "Home", exact: true }).click();
  await expect(canvas.getByRole("complementary", { name: "Sidebar", exact: true })).toBeVisible();
  await page.reload();
  await expect(canvas.getByRole("complementary", { name: "Sidebar", exact: true })).toBeVisible();
  await expect(contentHeading).toBeVisible();
});
