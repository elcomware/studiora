import { expect, test, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

// The Go tests prove which packs may bring a screen. Here one answers as if
// it had passed, and only the Studio's side is under test.
const screen = `export default (host) => {
  const h = host.React.createElement;
  return function Words({ doc, page, language, edit, open }) {
    const tag = language || host.words.onPageLanguages(doc)[0].tag;
    const words = host.words.pageWords(doc, page, tag);
    if (window.breakScreen) throw new Error("broken");
    return h("div", { className: "words", "data-contract": host.contract }, words.map((word) =>
      h("section", { key: word.path + word.field, "aria-label": word.original },
        h(host.WordEditor, { doc, page, word, tag, edit }),
        h("button", { onClick: () => open(page, tag, word) }, "Show on the page"))));
  };
};`;

async function withPanel(page: Page, script: string) {
  await page.route("**/call/4158329829", (route) => route.fulfill({ json: { permissions: ["languages"],
    panels: [{ id: "words", name: { en: "All words", fr: "Tous les textes" }, version: "1.0.0", place: "languages", styled: true }] } }));
  await page.route("**/add-on/words/1.0.0/ui.js", (route) => route.fulfill({ contentType: "text/javascript", body: script }));
  await page.route("**/add-on/words/1.0.0/ui.css", (route) => route.fulfill({ contentType: "text/css", body: ".words{display:grid}" }));
}

async function addLanguage(page: Page, tag: string) {
  const settings = page.getByRole("dialog", { name: "Website settings" });
  await settings.getByLabel("Language tag").fill(tag);
  await settings.getByRole("button", { name: "Add language", exact: true }).click();
}

test("an add-on opens its own screen, writes words and allows more languages", async ({ page }) => {
  await withPanel(page, screen);
  await page.goto("/");
  await createProject(page, "Add-on panel");
  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Pages", exact: true }).click();
  await page.getByRole("button", { name: "Add page" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /language/i }).first().click();
  await addLanguage(page, "fr");
  await addLanguage(page, "de");
  await page.getByRole("dialog", { name: "Website settings" }).getByRole("button", { name: "Close", exact: true }).click();
  const bar = page.getByRole("group", { name: "Page language" });
  await expect(bar.getByRole("button", { name: /^(Français|Deutsch)/ })).toHaveCount(2);

  await bar.getByRole("button", { name: /^Deutsch/ }).click();
  await page.getByRole("button", { name: "All words", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "All words", exact: true });
  await expect(dialog.locator(".words")).toHaveCSS("display", "grid");
  const title = dialog.getByRole("region", { name: "Home", exact: true }).first();
  await title.getByLabel("Page title").fill("Startseite");
  await expect(title.getByText("Ready")).toBeVisible();
  const menu = dialog.getByRole("region", { name: "Contact", exact: true }).first();
  await menu.getByRole("button", { name: "Show on the page" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(bar.getByRole("button", { name: /^Deutsch/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".language-words").first()).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();

  // A screen that breaks leaves the Studio as it was.
  await page.evaluate(() => { (window as unknown as { breakScreen: boolean }).breakScreen = true; });
  await page.getByRole("button", { name: "All words", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Your project is safe");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(bar).toBeVisible();
});
