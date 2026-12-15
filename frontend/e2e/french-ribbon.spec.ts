import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("French Studio finds the reported labels by English and shows the translated commands", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Interface en français");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  const prefs = page.getByRole("dialog", { name: "Préférences", exact: true });
  await expect(prefs.getByLabel("Langue de l’interface")).toHaveValue("fr");
  await prefs.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.frameLocator("iframe.canvas").locator("html")).toHaveAttribute("lang", "en");

  await page.keyboard.press("Control+k");
  const search = page.getByRole("searchbox", { name: "Rechercher une commande" });
  await expect(search).toBeFocused();
  for (const [query, phrase] of [
    ["2 cells", "2 cellules"],
    ["3 cells", "3 cellules"],
    ["4 cells", "4 cellules"],
    ["Footer columns", "Colonnes du pied de page"],
    ["Social icons", "Icônes des réseaux sociaux"],
    ["Arrows and dots", "Flèches et points"],
    ["Fixed", "Fixe"],
    ["Overlay on phones", "Superposition sur mobile"],
    ["Select header", "Sélectionner l’en-tête"],
    ["Select menu", "Sélectionner le menu"],
    ["Select footer", "Sélectionner le pied de page"],
    ["Submenus", "Sous-menus"],
    ["Timing", "Durée des diapositives"],
  ]) {
    await search.fill(query);
    await expect.soft(page.getByRole("option").filter({ hasText: phrase }).first(), query).toBeVisible();
  }
  await search.press("Escape");
  await expect(search).toBeHidden();
});
