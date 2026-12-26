import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("the outline says what each row is, filters by type and language and adds in a language", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Outline types");
  const outline = page.locator(".editor-outline-pages");
  const rows = outline.locator("button.outline-page");
  const kind = outline.getByRole("combobox", { name: "Filter by type" });
  const language = outline.getByRole("combobox", { name: "Filter by language" });
  const dialog = page.getByRole("dialog", { name: "Add page", exact: true });
  const add = () => outline.getByRole("button", { name: "Add page", exact: true }).click();

  await expect(outline.getByRole("button", { name: "Home", exact: true })).toHaveAccessibleDescription(/Home page.*Published/);
  await expect(outline.getByRole("button", { name: "About", exact: true })).toHaveAccessibleDescription(/^Page/);
  await expect(language).toHaveCount(0);

  // A shared part opens on the canvas and in the structure tree.
  await outline.getByRole("button", { name: "Footer: Footer", exact: true }).click();
  await expect(page.locator('[data-outline-path^="part:footer/"]').first()).toBeVisible();

  // Article layouts can be added and are then listed and open their view.
  await add();
  await dialog.getByRole("group", { name: "What to add" }).getByRole("radio", { name: "Article layouts" }).check();
  await expect(dialog.getByLabel("Page title")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Add article layouts" }).click();
  await expect(page.locator(".post-view-bar")).toBeVisible();
  await kind.selectOption("article");
  await expect(rows).toHaveCount(2);
  await outline.getByRole("button", { name: "Single article: Post", exact: true }).click();
  await expect(outline.getByRole("button", { name: "Single article: Post", exact: true })).toHaveAttribute("aria-current", "page");
  await kind.selectOption("");

  // With one language, the dialog leads to where another is added.
  await add();
  await dialog.getByRole("button", { name: "Add another language…" }).click();
  await expect(page.getByLabel("Language tag")).toBeFocused();
  await page.getByLabel("Language tag").fill("fr");
  await page.getByLabel("Visitor-facing language name").fill("Français");
  await page.getByRole("button", { name: "Add language", exact: true }).click();
  const place = page.getByLabel("Where its words are: Français", { exact: true });
  await expect(place).toHaveValue("page");
  await page.keyboard.press("Escape");

  // A language on the page keeps every page in its list.
  await language.selectOption("fr");
  await expect(outline.getByRole("button", { name: "About", exact: true })).toHaveCount(1);
  await language.selectOption("");

  // With pages of its own, the language lists only those.
  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "General", exact: true }).click();
  await page.getByRole("button", { name: "Website settings", exact: true }).click();
  await page.getByRole("dialog", { name: "Website settings", exact: true }).getByRole("tab", { name: "Language", exact: true }).click();
  await place.selectOption("separate");
  await page.keyboard.press("Escape");

  // Adding follows the language filter; a version copies its page.
  await language.selectOption("fr");
  await expect(outline.getByRole("button", { name: "About", exact: true })).toHaveCount(0);
  await add();
  await expect(dialog.getByLabel("Page language")).toHaveValue("fr");
  await dialog.getByLabel("Version of").selectOption("about");
  await expect(dialog.getByLabel("Page title")).toHaveValue("About");
  await dialog.getByLabel("Page title").fill("À propos");
  await dialog.getByRole("button", { name: "Add page", exact: true }).click();
  const added = outline.getByRole("button", { name: "À propos", exact: true });
  await expect(added).toHaveAttribute("aria-current", "page");
  await expect(added).toHaveAccessibleDescription(/Page.*Draft.*Français/);
  await expect(language).toHaveValue("fr");
  await expect(page.frameLocator("iframe.canvas").locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByText("All changes saved")).toBeVisible();
});
