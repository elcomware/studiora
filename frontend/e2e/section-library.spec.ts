import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { clickRibbonCommand } from "./fixtures/ribbon";

test.use({ actionTimeout: 8000 });

test("previews a real section without saving, then rearranges it without replacing its edits", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/");
  await createProject(page, "Studio section library");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const ribbon = page.getByRole("tab", { name: "Components", exact: true });
  await ribbon.click();
  const library = page.locator('[data-command="section-library"]');
  await expect(library).toBeVisible();
  await library.click();
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  const category = dialog.getByRole("combobox", { name: "Category" });
  await category.selectOption("faq");
  await dialog.getByRole("radio", { name: "Wide stack", exact: true }).check();
  const preview = dialog.locator("iframe.template-preview-frame");
  await expect(preview).toHaveAttribute("sandbox", "allow-same-origin");
  await expect(preview.contentFrame().getByRole("heading", { name: "Frequently asked questions" })).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Frequently asked questions" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Phone preview", exact: true }).click();
  await expect(preview).toHaveCSS("width", "390px");
  const previewBody = preview.contentFrame().locator("body");
  const siteStyle = await previewBody.evaluate(el => {
    const computed = getComputedStyle(el);
    return { background: computed.backgroundColor, font: computed.fontFamily };
  });
  const originalStyle = dialog.getByRole("button", { name: "Original style", exact: true });
  await originalStyle.press("Enter");
  await expect(originalStyle).toHaveAttribute("aria-pressed", "true");
  await expect(previewBody).toHaveCSS("background-color", "rgb(245, 242, 237)");
  await expect(previewBody).toHaveCSS("font-family", /Georgia/);
  await expect(canvas.locator("body")).toHaveCSS("background-color", siteStyle.background);
  await expect(canvas.locator("body")).toHaveCSS("font-family", siteStyle.font);
  await dialog.getByRole("button", { name: "Insert section", exact: true }).click();
  await expect(dialog).toBeHidden();

  const section = canvas.locator(".studiora-section");
  const heading = section.getByRole("heading", { name: "Frequently asked questions" });
  await expect(heading).toBeVisible();
  await expect(section.locator("details")).toHaveCount(3);
  await heading.click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await expect(heading).toHaveAttribute("data-studiora-sample", "true");
  await inspector.getByRole("button", { name: "Keep this text", exact: true }).click();
  await expect(heading).not.toHaveAttribute("data-studiora-sample", "true");
  await inspector.getByRole("textbox", { name: "Text", exact: true }).fill("Our updated questions");
  await expect(section.getByRole("heading", { name: "Our updated questions" })).toBeVisible();

  await ribbon.click();
  await clickRibbonCommand(page, "section-arrangement", "Ready-made sections");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("radio", { name: "Lead on the left", exact: true }).check();
  await dialog.getByRole("combobox", { name: "Answer behavior", exact: true }).selectOption("single");
  await expect(preview.contentFrame().getByRole("heading", { name: "Our updated questions" })).toBeVisible();
  await dialog.getByRole("button", { name: "Apply arrangement", exact: true }).click();
  await expect(section).toHaveClass(/section-frame-left/);
  await expect(section.locator("details")).toHaveCount(3);
  await expect(section.locator("details").first()).toHaveAttribute("name", /^studiora-faq-/);
  await expect(section.getByRole("heading", { name: "Our updated questions" })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(section).toHaveClass(/section-frame-stack/);
  await expect(section.locator("details").first()).not.toHaveAttribute("name");
  await expect(section.getByRole("heading", { name: "Our updated questions" })).toBeVisible();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(section).toHaveClass(/section-frame-left/);
  await expect(section.locator("details").first()).toHaveAttribute("name", /^studiora-faq-/);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(section).toHaveClass(/section-frame-left/);
  await expect(section.getByRole("heading", { name: "Our updated questions" })).toBeVisible();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("dialog", { name: "File" }).locator(".file-backstage-sidebar").getByRole("menuitem", { name: /^Export…/ }).click();
  const report = page.getByRole("dialog", { name: "Export as…" });
  await expect(report.getByText("Review unfinished section text and any unfinished media before exporting.")).toBeVisible();
  await expect(report.getByRole("button", { name: "Export", exact: true })).toBeDisabled();

});

test("opens the localized section library by keyboard at laptop widths without committing a preview", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Bibliothèque de sections");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();

  const components = page.getByRole("tab", { name: "Composants", exact: true });
  const dialog = page.getByRole("dialog", { name: "Bibliothèque de sections", exact: true });
  const preview = dialog.locator("iframe.template-preview-frame");
  const main = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  for (const width of [1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.keyboard.press("Alt");
    await expect(components.locator("[data-ribbon-keytip]")).toHaveText("I");
    await page.keyboard.press("i");
    await expect(components).toBeFocused();
    const command = page.locator('[data-command="section-library"]');
    if (!await command.isVisible()) {
      const sections = page.getByRole("button", { name: "Sections prédéfinies", exact: true });
      if (!await sections.isVisible()) await page.getByRole("button", { name: "Autres groupes", exact: true }).press("Enter");
      await sections.press("Enter");
    }
    await command.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleDescription("La page ne change pas tant que vous n’insérez pas la section.");
    await expect(dialog.locator("footer").getByRole("button", { name: "Insérer la section", exact: true })).toBeInViewport({ ratio: 1 });
    const category = dialog.getByRole("combobox", { name: "Catégorie", exact: true });
    await expect(category.getByRole("option")).toHaveCount(16);
    await category.selectOption("faq");
    const answersMode = dialog.getByRole("combobox", { name: "Ouverture des réponses", exact: true });
    await expect(answersMode.getByRole("option", { name: "Une seule réponse ouverte à la fois" })).toHaveCount(1);
    await answersMode.selectOption("single");
    const phone = dialog.getByRole("button", { name: "Aperçu sur téléphone", exact: true });
    await phone.press("Enter");
    await expect(preview).toHaveCount(1);
    await expect(preview).toHaveCSS("width", "390px");
    await expect(preview).toHaveAttribute("sandbox", "allow-same-origin");
    if (width === 1366) {
      const originalStyle = dialog.getByRole("button", { name: "Style d’origine", exact: true });
      await originalStyle.press("Enter");
      await expect(originalStyle).toHaveAttribute("aria-pressed", "true");
      await expect(preview.contentFrame().locator("body")).toHaveCSS("font-family", /Georgia/);
      await originalStyle.press("Enter");
      await expect(originalStyle).toHaveAttribute("aria-pressed", "false");
    }
    await expect(preview.contentFrame().locator("details")).toHaveCount(3);
    const answers = preview.contentFrame().locator("details");
    await expect(answers.first()).toHaveAttribute("name", /^studiora-faq-/);
    await answers.nth(0).locator("summary").press("Enter");
    await expect(answers.nth(0)).toHaveAttribute("open", "");
    await answers.nth(1).locator("summary").press("Enter");
    await expect(answers.nth(0)).not.toHaveAttribute("open", "");
    await expect(answers.nth(1)).toHaveAttribute("open", "");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(main.locator(".studiora-section")).toHaveCount(0);
  }
});
