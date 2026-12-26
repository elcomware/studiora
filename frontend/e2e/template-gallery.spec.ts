import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withDesigns } from "./fixtures/designs";
import { clickRibbonCommand } from "./fixtures/ribbon";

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
  await ribbon.getByRole("tab", { name: "Pages", exact: true }).click();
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

test("checks only wanted sections in a page kit, previews safely and makes one reversible edit", async ({ page }) => {
  await withDesigns(page);
  await page.setViewportSize({ width: 1024, height: 760 });
  await page.goto("/");
  await createProject(page, "Optional page sections");
  const live = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const dialog = page.getByRole("dialog", { name: "Template gallery" });
  const open = async () => {
    await ribbon.getByRole("tab", { name: "Pages", exact: true }).click();
    await clickRibbonCommand(page, "template-gallery", "Structure");
    await dialog.getByRole("button", { name: "Section kits", exact: true }).click();
  };
  const selectOnlyContact = async () => {
    await dialog.getByLabel("Page kit", { exact: true }).selectOption("contact");
    const hero = dialog.getByRole("checkbox", { name: "Hero", exact: true });
    await hero.focus();
    await hero.press("Space");
    await expect(hero).not.toBeChecked();
    await dialog.getByRole("checkbox", { name: "FAQ", exact: true }).uncheck();
  };

  await expect(live.getByRole("heading", { name: "What we do" })).toBeVisible();
  const contact = live.getByRole("heading", { name: "Get in touch", exact: true });
  const placeholder = live.getByRole("heading", { name: "Introduce your work", exact: true });
  await expect(contact).toHaveCount(0);
  await open();
  await selectOnlyContact();
  await dialog.getByRole("checkbox", { name: "Contact", exact: true }).uncheck();
  const add = dialog.getByRole("button", { name: "Add selected sections", exact: true });
  await expect(add).toBeDisabled();
  await dialog.getByRole("checkbox", { name: "Contact", exact: true }).check();
  await dialog.getByRole("button", { name: "Preview actual page", exact: true }).click();
  await dialog.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(dialog.locator("iframe.template-preview-frame")).toHaveCSS("width", "390px");
  await expect(dialog.frameLocator("iframe.template-preview-frame").getByRole("heading", { name: "Get in touch", exact: true })).toBeVisible();
  await expect(contact).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(contact).toHaveCount(0);

  await open();
  await selectOnlyContact();
  await add.click();
  await expect(dialog).toBeHidden();
  await expect(contact).toBeVisible();
  await expect(placeholder).toHaveCount(0);
  await expect(live.getByRole("heading", { name: "What we do" })).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(contact).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(contact).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(contact).toBeVisible();
  await page.getByRole("complementary", { name: "Outline", exact: true }).getByRole("button", { name: "About", exact: true }).click();
  await expect(contact).toHaveCount(0);
});

test("lists page kits in French without changing the page language", async ({ page }) => {
  await withDesigns(page);
  await page.setViewportSize({ width: 1024, height: 760 });
  await page.goto("/");
  await createProject(page, "Kits page bilingue");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  await page.getByRole("tab", { name: "Pages", exact: true }).click();
  const command = page.locator('[data-command="template-gallery"]');
  if (!await command.isVisible()) {
    const structure = page.getByRole("button", { name: "Structure", exact: true });
    if (!await structure.isVisible()) await page.getByRole("button", { name: "Autres groupes", exact: true }).click();
    await structure.click();
  }
  await command.click();
  const dialog = page.getByRole("dialog", { name: "Galerie de modèles" });
  await dialog.getByRole("button", { name: "Kits de sections", exact: true }).click();
  await dialog.getByLabel("Kit de page", { exact: true }).selectOption("article");
  await expect(dialog.getByRole("checkbox", { name: "Image et texte", exact: true })).toBeChecked();
  await expect(dialog.getByRole("button", { name: "Ajouter les sections cochées", exact: true })).toBeEnabled();
  await expect(page.locator("iframe.canvas:not(.template-preview-frame)").contentFrame().locator("html")).toHaveAttribute("lang", "en");
});

test("adds a Publication layout with author details and a real managed downloads block", async ({ page }) => {
  await withDesigns(page);
  await page.setViewportSize({ width: 1540, height: 940 });
  await page.goto("/");
  await createProject(page, "Publication page kit");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  await page.getByRole("tab", { name: "Pages", exact: true }).click();
  await clickRibbonCommand(page, "template-gallery", "Structure");
  const dialog = page.getByRole("dialog", { name: "Template gallery" });
  await dialog.getByRole("button", { name: "Section kits", exact: true }).click();
  await dialog.getByLabel("Page kit", { exact: true }).selectOption("publication");
  await expect(dialog.getByText(/not a CMS post/)).toBeVisible();
  await dialog.getByRole("button", { name: "Preview actual page", exact: true }).click();
  const preview = dialog.frameLocator(".template-preview-frame");
  await expect(preview.getByRole("heading", { name: "Part facts", exact: true })).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Part facts", exact: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Add selected sections", exact: true }).click();

  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  await expect(canvas.getByText("Test author", { exact: true })).toBeVisible();
  await expect(canvas.getByText("Test date", { exact: true })).toBeVisible();
  const downloads = canvas.locator(".studiora-download-list");
  await expect(downloads).toContainText("No downloads selected.");
  await expect(downloads.getByRole("link")).toHaveCount(0);
  await downloads.click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await inspector.getByRole("button", { name: "Choose downloads" }).click();
  const managed = page.getByRole("dialog", { name: "Choose downloads" });
  await expect(managed.getByRole("button", { name: "Upload PNG, JPEG or PDF" })).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(canvas.getByRole("heading", { name: "Part files", exact: true })).toBeVisible();
  await expect(downloads).toContainText("No downloads selected.");
});
