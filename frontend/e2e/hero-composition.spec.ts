import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { clickRibbonCommand } from "./fixtures/ribbon";

test.use({ actionTimeout: 8_000 });

test("hero composition previews native form or slider without writing and inserts the selected content once", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/");
  await createProject(page, "Hero composition");
  let saves = 0;
  page.on("request", req => {
    if (req.method() === "POST" && new URL(req.url()).pathname.endsWith("/call/2022586983")) saves++;
  });
  const appCanvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const tool = page.getByRole("dialog", { name: "Section library", exact: true });
  const sample = tool.frameLocator("iframe.template-preview-frame");
  const placed = appCanvas.locator(".section-category-hero");

  const open = async () => {
    await page.getByRole("tab", { name: "Components", exact: true }).click();
    await page.locator('[data-command="section-library"]').press("Enter");
    await tool.getByRole("combobox", { name: "Category", exact: true }).selectOption("hero");
    await expect(tool.locator("iframe.template-preview-frame")).toHaveAttribute("sandbox", "allow-same-origin");
  };
  await open();
  await tool.getByRole("combobox", { name: "Hero composition", exact: true }).selectOption("form");
  await expect(sample.getByRole("textbox", { name: "Name", exact: true })).toBeDisabled();
  await expect(sample.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
  await expect(placed).toHaveCount(0);
  await expect(tool).toHaveAccessibleDescription("Nothing changes on the page until you insert the section.");
  expect(saves).toBe(0);
  await tool.getByRole("button", { name: "Insert section", exact: true }).click();
  await expect(placed).toHaveCount(1);
  await expect(placed.first().getByRole("textbox", { name: "Name", exact: true })).toBeDisabled();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  expect(saves).toBe(1);

  await open();
  await tool.getByRole("combobox", { name: "Hero composition", exact: true }).selectOption("slider");
  await expect(sample.getByRole("region", { name: "Slideshow", exact: true }).locator(".slide")).toHaveCount(2);
  await expect(sample.getByRole("heading", { name: "Who you help" })).toBeAttached();
  await expect(sample.getByRole("heading", { name: "What you do" })).toBeAttached();
  await expect(placed).toHaveCount(1);
  await tool.getByRole("button", { name: "Insert section", exact: true }).click();
  await expect(placed).toHaveCount(2);
  await expect(placed.nth(1).getByRole("region", { name: "Slideshow", exact: true }).locator(".slide")).toHaveCount(2);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  expect(saves).toBe(2);
  await page.reload();
  await expect(placed.first().getByRole("textbox", { name: "Name", exact: true })).toBeDisabled();
  await expect(placed.nth(1).getByRole("region", { name: "Slideshow", exact: true }).locator(".slide")).toHaveCount(2);
});

test("the localized Hero chooser works by keyboard at common desktop widths and cancels without inserting", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Bandeau");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  const components = page.getByRole("tab", { name: "Composants", exact: true });
  const dialog = page.getByRole("dialog", { name: "Bibliothèque de sections", exact: true });
  const command = page.locator('[data-command="section-library"]');
  const composition = dialog.getByRole("combobox", { name: "Composition du bandeau", exact: true });
  const category = dialog.getByRole("combobox", { name: "Catégorie", exact: true });
  const preview = dialog.locator("iframe.template-preview-frame");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  for (const width of [1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.keyboard.press("Alt");
    await expect(components.locator("[data-ribbon-keytip]")).toHaveText("I");
    await page.keyboard.press("i");
    await expect(components).toBeFocused();
    if (!await command.isVisible()) {
      const sections = page.getByRole("button", { name: "Sections prédéfinies", exact: true });
      if (!await sections.isVisible()) await page.getByRole("button", { name: "Autres groupes", exact: true }).press("Enter");
      await sections.press("Enter");
    }
    await command.press("Enter");
    await expect(composition).toBeVisible();
    await expect(composition.getByRole("option", { name: "Avec diaporama", exact: true })).toHaveCount(1);
    await composition.press("End");
    await expect(composition).toHaveValue("slider");
    await expect(preview.contentFrame().getByRole("region", { name: "Slideshow", exact: true }).locator(".slide")).toHaveCount(2);
    await composition.press("ArrowUp");
    await expect(composition).toHaveValue("form");
    await expect(preview.contentFrame().getByRole("textbox", { name: "Name", exact: true })).toBeDisabled();
    await category.selectOption("faq");
    await expect(composition).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(canvas.locator(".section-category-hero")).toHaveCount(0);
  }
});

test("an authored hero badge and secondary destination stay intact through arrangement and undo", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Hero with optional content");
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  const preview = dialog.frameLocator("iframe.template-preview-frame");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const hero = canvas.locator(".section-category-hero");
  const components = page.getByRole("tab", { name: "Components", exact: true });
  await components.click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  await dialog.getByRole("combobox", { name: "Hero composition", exact: true }).selectOption("form");
  await dialog.getByText("Badge and secondary action", { exact: true }).click();
  await dialog.getByRole("textbox", { name: "Badge text", exact: true }).fill("Opening week");
  const second = dialog.getByRole("combobox", { name: "Secondary destination", exact: true });
  await expect(second.getByRole("option", { name: "About", exact: true })).toHaveCount(0);
  await second.selectOption("contact");
  await expect(preview.getByText("Opening week", { exact: true })).toBeVisible();
  await expect(preview.getByRole("link", { name: "Contact", exact: true })).toHaveAttribute("href", /contact/);
  await expect(hero).toHaveCount(0);
  await dialog.getByRole("button", { name: "Insert section", exact: true }).click();
  const badge = hero.getByText("Opening week", { exact: true });
  await expect(badge).toBeVisible();
  await badge.click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("textbox", { name: "Text", exact: true }).fill("Opening month");
  await expect(hero.getByText("Opening month", { exact: true })).toBeVisible();

  await components.click();
  await clickRibbonCommand(page, "section-arrangement", "Ready-made sections");
  await expect(dialog.getByText("Badge and secondary action", { exact: true })).toHaveCount(0);
  await dialog.getByRole("radio", { name: "Lead on the left", exact: true }).check();
  await dialog.getByRole("button", { name: "Apply arrangement", exact: true }).click();
  await expect(hero).toHaveClass(/section-frame-left/);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(hero).toHaveClass(/section-frame-stack/);
  await expect(hero.getByText("Opening month", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(hero).toHaveClass(/section-frame-left/);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(hero.getByText("Opening month", { exact: true })).toBeVisible();
  await expect(hero.getByRole("textbox", { name: "Name", exact: true })).toBeDisabled();
  await expect(hero.getByRole("link", { name: "Contact", exact: true })).toHaveAttribute("href", /contact/);
});
