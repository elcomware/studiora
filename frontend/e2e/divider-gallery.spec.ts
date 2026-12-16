import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test.use({ actionTimeout: 8_000 });

test("browses real divider specimens by family without committing a preview", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await createProject(page, "Divider specimen fixture");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  const command = page.locator('[data-command="divider-gallery"]');
  await expect(command).toBeVisible();
  await command.click();
  const picker = page.getByRole("dialog", { name: "Dividers gallery", exact: true });
  const family = picker.getByRole("combobox", { name: "Divider family", exact: true });
  for (const label of ["Lines", "Icons", "Text", "Shapes", "Space", "Decorative"]) {
    await expect(family.getByRole("option", { name: label, exact: true })).toHaveCount(1);
  }
  const choices = picker.locator("[data-divider-specimen]");
  expect(await choices.count()).toBeGreaterThanOrEqual(60);
  expect(await choices.evaluateAll(cards => new Set(cards.map(card => card.getAttribute("data-divider-specimen"))).size))
    .toBe(await choices.count());
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const before = await canvas.locator("[data-divider-style]").count();
  await family.selectOption("text");
  const interlude = picker.getByRole("button", { name: "Interlude", exact: true }).locator(".divider-center").first();
  await expect(interlude).toHaveText("Interlude");
  const lines = await interlude.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects().length;
  });
  expect(lines).toBe(1);

  await family.selectOption({ label: "Lines" });
  const rule = picker.getByRole("button", { name: "Double rule", exact: true });
  await rule.focus();
  await page.keyboard.press("Enter");
  const insert = picker.getByRole("button", { name: "Insert divider", exact: true });
  await expect(insert).toBeInViewport({ ratio: 1 });
  await expect(picker.locator("footer").getByRole("button", { name: "Insert divider", exact: true })).toBeVisible();
  await expect(picker).not.toContainText("Changes apply to the canvas and save automatically.");
  await expect(picker).not.toContainText("All changes saved");
  const familyBox = await family.boundingBox();
  const searchBox = await picker.getByRole("searchbox").boundingBox();
  expect(Math.abs(familyBox!.y - searchBox!.y)).toBeLessThanOrEqual(1);
  await expect(picker.locator('[data-divider-preview="light"]')).toBeVisible();
  await expect(picker.locator('[data-divider-preview="dark"]')).toBeVisible();
  await expect(picker.locator('[data-divider-preview="dark"] hr')).toHaveCSS("border-top-style", "double");
  const light = await picker.locator('[data-divider-preview="light"]').evaluate(el => getComputedStyle(el).backgroundColor);
  const dark = await picker.locator('[data-divider-preview="dark"]').evaluate(el => getComputedStyle(el).backgroundColor);
  expect(light).not.toBe(dark);
  await page.keyboard.press("ArrowRight");
  await expect(picker.getByRole("button", {name:"Double rule, full width",exact:true})).toBeFocused();
  await expect(canvas.locator("[data-divider-style]")).toHaveCount(before);
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(canvas.locator("[data-divider-style]")).toHaveCount(before);
  await command.click();
  await picker.getByRole("combobox", { name: "Divider family", exact: true }).selectOption({ label: "Lines" });
  await picker.getByRole("button", { name: "Double rule", exact: true }).click();
  await picker.getByRole("textbox", { name: "Width", exact: true }).fill("64%");
  await picker.getByRole("button", { name: "Insert divider", exact: true }).click();
  await expect(canvas.locator('[data-divider-style="double"]')).toHaveCount(1);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  const original = canvas.locator('[data-divider-style="double"]');
  await expect(original).toHaveCount(1);
  await expect(original).toHaveCSS("border-top-style","double");
  await expect(original).toHaveAttribute("aria-hidden","true");
  await original.click();
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await command.click();
  await picker.getByRole("combobox", { name: "Divider family", exact: true }).selectOption("lines");
  await picker.getByRole("button", { name: "Dashed rule", exact: true }).click();
  await expect(picker.getByRole("textbox", { name: "Width", exact: true })).toHaveValue("64%");
  await picker.getByRole("checkbox", { name: "Mark as a topic break", exact: true }).check();
  await picker.getByRole("button", { name: "Replace divider", exact: true }).click();
  const updated = canvas.locator('[data-divider-style="dashed"]');
  await expect(updated).toHaveCount(1);
  await expect(original).toHaveCount(0);
  await expect(updated).not.toHaveAttribute("aria-hidden");
  await page.getByRole("button", {name:"Undo",exact:true}).click();
  await expect(original).toHaveCount(1);
});

test("the French Divider gallery is reachable by keyboard and cancels at three widths", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Séparateurs au clavier");
  await page.getByRole("button",{name:"File",exact:true}).click();
  await page.getByRole("menuitem",{name:/^Preferences/}).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog",{name:"Préférences",exact:true}).getByRole("button",{name:"Fermer",exact:true}).click();
  const tab = page.getByRole("tab",{name:"Éléments",exact:true});
  const command = page.locator('[data-command="divider-gallery"]');
  const dialog = page.getByRole("dialog",{name:"Galerie de séparateurs",exact:true});
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  for (const width of [1024,1366,1920]) {
    await page.setViewportSize({width,height:900});
    await page.keyboard.press("Alt");
    const tip = tab.locator("[data-ribbon-keytip]");
    await expect(tip).toBeVisible();
    await page.keyboard.press((await tip.innerText()).toLowerCase());
    await expect(tab).toBeFocused();
    if (!await command.isVisible()) {
      const group = page.getByRole("button",{name:"Séparateurs",exact:true});
      if (!await group.isVisible()) await page.getByRole("button",{name:"Autres groupes",exact:true}).press("Enter");
      await group.press("Enter");
    }
    await expect(command).toHaveAccessibleName(/Galerie de séparateurs/);
    await command.press("Enter");
    await expect(dialog).toHaveAccessibleDescription("Aperçu uniquement. La page change à l’application du séparateur.");
    await expect(dialog.locator("footer").getByRole("button", { name: "Insérer le séparateur", exact: true })).toBeInViewport({ ratio: 1 });
    const family = dialog.getByRole("combobox",{name:"Famille de séparateurs",exact:true});
    await family.selectOption("shapes");
    const wave = dialog.getByRole("button",{name:"Vague douce",exact:true});
    await wave.press("Enter");
    await expect(dialog.locator('[data-divider-preview="dark"]')).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(canvas.locator("[data-divider-style]")).toHaveCount(0);
  }
});
