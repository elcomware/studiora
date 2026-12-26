import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withDesigns, withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("French Studio finds the reported labels by English and shows the translated commands", async ({ page }) => {
  await withDesigns(page);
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
    ["Arrows and dots", "Navigation"],
    ["Flèches et points", "Navigation"],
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

  // Check rendered controls too, rather than only the search dictionary.
  const leakedLabels = /\b(?:[234] cells|Footer columns|Social icons|Arrows and dots|Fixed|Overlay on phones|Select header|Select menu|Select footer|Submenus|Timing)\b/i;
  const tabs = page.getByRole("tablist", { name: "Ruban", exact: true }).getByRole("tab");
  for (const id of await tabs.evaluateAll(elements => elements.map(element => element.id))) {
    const tab = page.locator(`#${id}`);
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#ribbon-panel")).not.toContainText(leakedLabels);
  }

  for (const [source, label] of [
    ["Website settings", "Réglages du site"],
    ["Page settings", "Réglages de la page"],
    ["Templates and parts", "Modèles et parties"],
    ["Hero patterns", "Compositions de bannière"],
  ]) {
    await page.keyboard.press("Control+k");
    await search.fill(source);
    const option = page.getByRole("option").first();
    await expect(option, source).toBeVisible();
    await option.click();
    const dialog = page.getByRole("dialog", { name: label, exact: true });
    await expect(dialog, source).toBeVisible();
    await expect(dialog).not.toContainText(leakedLabels);
    await dialog.getByRole("button", { name: "Fermer", exact: true }).click();
  }

  const frame = page.frameLocator("iframe.canvas");
  await frame.getByRole("heading", { name: "What we do", exact: true }).click();
  await page.locator('[data-command="view-element-source"]').click();
  const source = page.getByRole("dialog", { name: "Code source de l’élément", exact: true });
  await expect(source).toBeVisible();
  await source.getByRole("button", { name: "Fermer", exact: true }).click();
  const file = page.getByRole("button", { name: "Fichier", exact: true });
  await file.click();
  const backstage = page.getByRole("dialog", { name: "Fichier", exact: true });
  await expect(backstage.getByRole("region", { name: "Projets récents", exact: true })).toBeVisible();
  await backstage.getByRole("menuitem", { name: /^Historique/ }).click();
  await expect(backstage.getByRole("region", { name: "Historique", exact: true })).toBeVisible();
  await backstage.getByRole("menuitem", { name: /^Exporter…/ }).click();
  const exported = page.getByRole("dialog", { name: "Exporter sous…", exact: true });
  await expect(exported).toBeVisible();
  await exported.getByRole("button", { name: "Fermer", exact: true }).click();
});
