import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("the outline says what each row is, filters by type and language and adds pages in all languages", async ({ page }) => {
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
  await expect(page.getByLabel("Where its words are: Français", { exact: true })).toHaveCount(0);
  // The free app holds two languages; the rest is a note, not a page for each language.
  await expect(page.getByLabel("Language tag")).toHaveCount(0);
  await expect(page.locator('[data-paid-tool="languages"]')).toContainText("The Translate add-on allows more");
  await page.keyboard.press("Escape");

  // Each page is in both languages, and so is a new one. It asks for no language.
  await language.selectOption("fr");
  await expect(outline.getByRole("button", { name: "About", exact: true })).toHaveCount(1);
  await language.selectOption("");
  await add();
  await expect(dialog.getByLabel("Page language")).toHaveCount(0);
  await expect(dialog.getByText("in every language: English, Français")).toBeVisible();
  await dialog.getByLabel("Page title").fill("Prices");
  await dialog.getByRole("button", { name: "Add page", exact: true }).click();
  const added = outline.getByRole("button", { name: "Prices", exact: true });
  await expect(added).toHaveAttribute("aria-current", "page");
  await expect(added).toHaveAccessibleDescription(/Page.*Draft.*English, Français/);
  await page.getByRole("group", { name: "Page language" }).getByRole("button", { name: /^Français/ }).click();
  await expect(page.frameLocator("iframe.canvas").locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByText("All changes saved")).toBeVisible();
});

test("an older project lists a page once for all its languages, and offers to join them", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Older languages");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: [project, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const doc = (await call("LoadWorkspace")).design;
  doc.site = { ...doc.site, locales: [{ tag: "fr", label: "Français" }] };
  expect((await call("SaveDesign", doc)).saved).toBe(true);
  await page.reload();
  const outline = page.locator(".editor-outline-pages"), dialog = page.getByRole("dialog", { name: "Add page", exact: true });
  const language = outline.getByRole("combobox", { name: "Filter by language" });

  // Such a project can still add a version. Adding follows the language filter.
  await language.selectOption("fr");
  await expect(outline.getByRole("button", { name: "About", exact: true })).toHaveCount(0);
  await outline.getByRole("button", { name: "Add page", exact: true }).click();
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

  // Without the filter it is one row, and the bar above the page changes the language.
  await language.selectOption("");
  await expect(added).toHaveCount(0);
  const about = outline.getByRole("button", { name: "About", exact: true });
  await expect(about).toHaveAttribute("aria-current", "page");
  await expect(about).toHaveAccessibleDescription(/English, Français/);
  await about.click();
  await expect(page.frameLocator("iframe.canvas").locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("group", { name: "Page language" }).getByRole("button", { name: "Français", exact: true }).click();
  await expect(page.frameLocator("iframe.canvas").locator("html")).toHaveAttribute("lang", "fr");
  await page.getByRole("button", { name: "Put all languages on one page" }).click();
  await expect(page.getByRole("dialog", { name: "Translate", exact: true })).toBeVisible();
});
