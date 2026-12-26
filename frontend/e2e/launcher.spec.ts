import axe from "axe-core";
import { expect, test, type Page } from "@playwright/test";

async function create(page: Page, name: string, starter: string) {
  await page.goto("/");
  await page.getByRole("region", { name: "Choose a starter" }).getByRole("button", { name: starter, exact: true }).click();
  await page.getByRole("region", { name: "Preview", exact: true }).getByRole("button", { name: "Use this starter", exact: true }).click();
  await page.getByLabel("Project name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Choose folder…", exact: true }).click();
  await page.getByRole("button", { name: "Create and open editor", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
}

test("shows each project as its own saved, styled home page", async ({ page }) => {
  await create(page, "Cover proof", "Business");
  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "Design and building under one roof", exact: true });
  await heading.click();
  const field = page.getByRole("complementary", { name: "Inspector" }).getByLabel("Text", { exact: true }).first();
  await field.fill("Seen on the launcher");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.getByRole("button", { name: "← Projects" }).click();

  const details = page.getByRole("region", { name: "Project details" });
  const cover = details.locator(".project-cover iframe").contentFrame();
  await expect(cover.getByText("Seen on the launcher", { exact: true })).toBeVisible();
  // Raw HTML was the reported fault: the design's own styles must apply.
  const authored = await cover.locator("body").evaluate((body) => ({
    margin: getComputedStyle(body).marginTop,
    sheet: [...body.ownerDocument.styleSheets].some((sheet) => sheet.cssRules.length > 20),
    scripts: body.ownerDocument.scripts.length,
  }));
  expect(authored).toEqual({ margin: "0px", sheet: true, scripts: 0 });
  const [frame, box] = [await details.locator(".project-cover iframe").boundingBox(), await details.locator(".project-cover").boundingBox()];
  expect(Math.abs(frame!.width - box!.width)).toBeLessThan(3);
  expect(frame!.height).toBeGreaterThanOrEqual(box!.height - 3);

  // The picture is decoration: Tab goes from the card to the next control.
  await page.locator(".desk-project-card").first().focus();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("IFRAME");
  }
});

test("offers no Add-ons screen in a build that accepts no add-ons", async ({ page }) => {
  const answered = page.waitForResponse(async (response) => response.url().includes("/call/") && (await response.text()).includes('"available":false'));
  await page.goto("/");
  await answered;
  await expect(page.getByRole("button", { name: "Preferences", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add-ons", exact: true })).toHaveCount(0);
});

test("draws only the project pictures near the view", async ({ page }) => {
  await create(page, "Bounded covers", "Agency");
  const recent = await page.evaluate(() => location.search);
  const dir = new URLSearchParams(recent).get("studio")!;
  await page.goto("about:blank");
  let covers = 0;
  await page.route("**/call/*", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.startsWith('{"projectId"')) covers++;
    if (body.startsWith('[{"id"') && body.includes('"openedAt"')) {
      const first = JSON.parse(body).find((item: { dir: string }) => item.dir === dir);
      const many = Array.from({ length: 20 }, (_, index) => ({ ...first, dir: index ? `${dir}/../${dir.split("/").pop()}${"/.".repeat(index)}` : dir, name: `Project ${index + 1}` }));
      await route.fulfill({ response, body: JSON.stringify(many) });
      return;
    }
    await route.fulfill({ response, body });
  });
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.goto("/");
  await page.getByRole("button", { name: "My projects", exact: true }).click();
  await expect(page.locator(".desk-project-card")).toHaveCount(20);
  await expect(page.locator(".desk-project-card").first().locator(".project-cover[data-drawn]")).toHaveCount(1);
  await page.waitForTimeout(500);
  expect(await page.locator(".project-cover iframe").count()).toBeLessThanOrEqual(12);
  expect(covers).toBeLessThan(20);
  await page.locator(".desk-project-card").last().scrollIntoViewIfNeeded();
  await expect(page.locator(".desk-project-card").first().locator("iframe")).toHaveCount(0);
  // Pictures asked for by the scroll may still be on their way.
  await page.unrouteAll({ behavior: "wait" });
});

const hidden = (page: Page) => page.locator("main").evaluate((main) => [main.scrollWidth - main.clientWidth, main.scrollHeight - main.clientHeight]);

test("fits Home in the window: a full-width banner, then the starters beside a preview", async ({ page }) => {
  await create(page, "Layout proof", "Portfolio");
  await page.getByRole("button", { name: "← Projects" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  const box = async (name: string) => (await page.getByRole("region", { name, exact: true }).boundingBox())!;
  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 700], [1280, 720], [1024, 640]]) {
    await page.setViewportSize({ width, height });
    const main = (await page.locator("main").boundingBox())!;
    const hero = (await page.locator(".launcher-hero").boundingBox())!;
    expect([hero.x, hero.y, hero.width], `banner at ${width}`).toEqual([main.x, main.y, main.width]);
    const [layouts, preview] = [await box("Choose a starter"), await box("Preview")];
    expect(layouts.y).toBeGreaterThan(hero.y + hero.height);
    expect(Math.abs(layouts.y - preview.y)).toBeLessThan(1);
    expect(layouts.x + layouts.width).toBeLessThan(preview.x);
    const rows = await page.locator(".launcher-starter").evaluateAll((cards) => new Set(cards.map((card) => Math.round(card.getBoundingClientRect().top))).size);
    expect(rows, `layout rows at ${width}`).toBe(2);
    expect(await hidden(page), `nothing to scroll at ${width}x${height}`).toEqual([0, 0]);
  }
  await page.getByRole("button", { name: "Blank", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Blank", exact: true })).toBeChecked();
  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 700], [1024, 640]]) {
    await page.setViewportSize({ width, height });
    expect(await hidden(page), `New project at ${width}x${height}`).toEqual([0, 0]);
    await expect(page.getByRole("button", { name: "Create and open editor", exact: true })).toBeInViewport({ ratio: 1 });
  }
});

test("finds and uses a starter from the sidebar", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Starters", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Starters" })).toBeVisible();
  const cards = page.locator(".desk-starter-card");
  await expect(page.getByRole("region", { name: "Complete websites" }).locator(".desk-starter-card")).toHaveCount(4);
  const bare = page.getByRole("region", { name: "Blank and bare" }).locator(".desk-starter-card");
  await expect(bare).toHaveText([/Blank/, /Basic site/, /One page/, /Side menu/]);
  await bare.first().click();
  await expect(page.getByRole("region", { name: "Selected starter" }).getByRole("heading", { name: "Blank" })).toBeVisible();
  const details = page.getByRole("region", { name: "Selected starter" });
  await page.getByRole("searchbox", { name: "Find starters" }).fill("nothing like this");
  await expect(page.getByText("No starters match that search.")).toBeVisible();
  await page.getByRole("searchbox", { name: "Find starters" }).fill("food");
  await expect(cards).toHaveCount(1);
  await expect(details.getByRole("heading", { name: "Restaurant" })).toBeVisible();
  await expect(details.getByText("6 pages · English")).toBeVisible();
  await details.getByRole("button", { name: "Use this starter" }).press("Enter");
  await expect(page.getByRole("radio", { name: "Restaurant", exact: true })).toBeChecked();
});

test("keeps Home and the gallery in shape with many large starters", async ({ page }) => {
  await page.route("**/call/*", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (!body.startsWith('[{"id":"blank"')) return route.fulfill({ response, body });
    const list = JSON.parse(body) as { id: string }[];
    const large = Array.from({ length: 9 }, (_, index) => ({ ...list[1], id: `made-up-${index}`, name: `Made-up organisation number ${index + 1}`,
      category: "Education", pages: 204, languages: ["en", "fr", "ar"], translations: null }));
    await route.fulfill({ response, body: JSON.stringify([list[0], ...large, ...list.slice(1)]) });
  });
  await page.goto("/");
  for (const [width, height] of [[1440, 900], [1024, 640], [390, 760]]) {
    await page.setViewportSize({ width, height });
    await page.getByRole("button", { name: "Home", exact: true }).click();
    const all = page.getByRole("button", { name: "See all 17 starters", exact: true });
    await expect(all).toBeVisible();
    await expect(page.locator(".launcher-starter:visible")).toHaveCount(width > 760 ? 9 : 6);
    if (width > 760) {
      const [grid, preview] = [(await page.locator(".launcher-starter-grid").boundingBox())!, (await page.locator(".starter-preview").boundingBox())!];
      expect(Math.abs(grid.y - preview.y), `level at ${width}`).toBeLessThan(2);
    }
    expect((await hidden(page)).slice(0, width > 760 ? 2 : 1), `Home at ${width}`).toEqual(width > 760 ? [0, 0] : [0]);
    await all.click();
    await expect(page.locator(".desk-starter-card")).toHaveCount(17);
    await page.locator(".desk-starter-card").nth(8).click();
    const details = page.getByRole("region", { name: "Selected starter" });
    await expect(details.getByText("204 pages · English, French, Arabic")).toBeVisible();
    await expect(details.getByRole("button", { name: "Use this starter" })).toBeInViewport();
    expect(await page.locator("main").evaluate((main) => main.scrollWidth - main.clientWidth), `Starters at ${width}`).toBe(0);
  }
});

test("changes language and preferences without opening a project", async ({ page }) => {
  await create(page, "Language proof", "Portfolio");
  await page.getByRole("button", { name: "← Projects" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByLabel("Interface language", { exact: true }).selectOption("fr");
  await expect(page.getByRole("heading", { level: 1, name: "Bienvenue dans Studiora" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("region", { name: "Aperçu", exact: true })).toContainText("Une entreprise de conception");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Bienvenue dans Studiora" })).toBeVisible();

  const open = page.getByRole("button", { name: "Préférences", exact: true });
  await open.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Préférences" });
  await dialog.getByLabel("Ouvrir le dernier projet dans Studio au démarrage").check();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("studiora.prefs")!))).toMatchObject({ interfaceLocale: "fr", reopenLast: true });

  for (const [width, height] of [[1440, 900], [1024, 640], [390, 760]]) {
    await page.setViewportSize({ width, height });
    for (const view of ["Accueil", "Mes projets", "Modèles", "Nouveau projet"]) {
      await page.getByRole("button", { name: view, exact: true }).click();
      await expect(page.locator("main h1")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${view} at ${width}`).toBeLessThanOrEqual(width);
      const clipped = await page.locator(".project-desk button").evaluateAll((buttons) => buttons
        .filter((button) => button.checkVisibility() && button.scrollWidth > button.clientWidth + 1).map((button) => button.textContent));
      expect(clipped, `${view} at ${width}`).toEqual([]);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const view of ["Accueil", "Mes projets", "Modèles", "Nouveau projet"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    await expect(page.locator(".project-cover[data-drawn], .desk-starter-details img, .launcher-preview img, .setup-window").first()).toBeVisible();
    await page.evaluate(axe.source);
    const problems = await page.evaluate(async () => {
      const { axe } = window as typeof window & { axe: { run: (context: unknown, options: unknown) => Promise<{ violations: { id: string }[] }> } };
      return (await axe.run({ exclude: [".project-cover iframe"] }, { resultTypes: ["violations"] })).violations.map(({ id }) => id);
    });
    expect(problems, view).toEqual([]);
  }
});

test.describe("on a French computer", () => {
  test.use({ locale: "fr-FR" });
  test("starts in French until another language is chosen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Bienvenue dans Studiora" })).toBeVisible();
    await page.getByLabel("Langue de l’interface", { exact: true }).selectOption("en");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Welcome to Studiora" })).toBeVisible();
  });
});

test("keeps typing in the project name while the folder button is pressed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project", exact: true }).click();
  const name = page.getByLabel("Project name", { exact: true });
  await name.pressSequentially("Baker");
  await page.getByRole("button", { name: "Choose folder…", exact: true }).hover();
  await page.mouse.down();
  await page.keyboard.type("y");
  await page.mouse.up();
  await expect(name).toHaveValue("Bakery");
  await expect(page.getByText(/\/bakery$/)).toBeVisible();
});
