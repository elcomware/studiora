import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withDesigns } from "./fixtures/designs";
import { clickRibbonCommand } from "./fixtures/ribbon";

test.use({ actionTimeout: 8_000 });

test.beforeEach(({ page }) => withDesigns(page));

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
    await expect(components).toHaveAttribute("aria-selected", "true");
    // Focus moves immediately, before the React/ResizeObserver ribbon fit
    // for the newly selected tab is necessarily visible. Wait for that fit
    // before deciding which of the real keyboard routes is present.
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const sections = page.getByRole("button", { name: "Sections prédéfinies", exact: true });
    const more = page.getByRole("button", { name: "Autres groupes", exact: true });
    await expect.poll(async () => await command.isVisible() || await sections.isVisible() || await more.isVisible()).toBe(true);
    if (!await command.isVisible()) {
      if (!await sections.isVisible()) await more.press("Enter");
      await sections.press("Enter");
    }
    await command.press("Enter");
    await expect(composition).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Voir les bandeaux vidéo et autres modèles", exact: true })).toBeVisible();
    await expect(composition.getByRole("option", { name: "Avec diaporama", exact: true })).toHaveCount(1);
    await composition.press("End");
    await expect(composition).toHaveValue("slider");
    await expect(preview.contentFrame().getByRole("region", { name: "Slideshow", exact: true }).locator(".slide")).toHaveCount(2);
    await composition.press("ArrowUp");
    await expect(composition).toHaveValue("form");
    await expect(preview.contentFrame().getByRole("textbox", { name: "Name", exact: true })).toBeDisabled();
    await expect(composition.getByRole("option", { name: "Texte uniquement", exact: true })).toHaveCount(1);
    await composition.press("ArrowUp");
    await expect(composition).toHaveValue("text");
    await expect(preview.contentFrame().locator(".section-category-hero .section-slot-body")).toHaveCount(0);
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
  await expect(dialog.getByRole("button", { name: "Browse cinematic and other hero patterns", exact: true })).toHaveCount(0);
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

test("a text-only hero keeps the headline, action and editable layout without a spare body", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await createProject(page, "Text-only hero fixture");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  const visible = dialog.frameLocator("iframe.template-preview-frame").locator(".section-category-hero");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const placed = canvas.locator(".section-category-hero");
  const composition = dialog.getByRole("combobox", { name: "Hero composition", exact: true });
  await expect(composition.getByRole("option", { name: "Text only", exact: true })).toHaveCount(1);
  await composition.selectOption("text");
  await dialog.getByRole("radio", { name: "Lead on the left", exact: true }).check();
  await expect(visible.getByRole("heading", { name: "Introduce your work" })).toBeVisible();
  await expect(visible.getByRole("link", { name: "Explore", exact: true })).toHaveAttribute("href", /about/);
  await expect(visible.locator(".section-slot-body, form, video, img, .slide")).toHaveCount(0);
  await expect(placed).toHaveCount(0);
  await dialog.getByRole("button", { name: "Insert section", exact: true }).press("Enter");
  await expect(placed).toHaveClass(/section-frame-left/);
  await expect(placed.locator(".section-slot-body")).toHaveCount(0);
  const heading = placed.getByRole("heading", { name: "Introduce your work" });
  await expect(heading).toBeVisible();
  await heading.click();
  await page.getByRole("complementary", { name: "Inspector" }).getByRole("textbox", { name: "Text", exact: true }).fill("An authored welcome");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(placed.getByRole("heading", { name: "An authored welcome", exact: true })).toBeVisible();
  await expect(placed.getByRole("link", { name: "Explore", exact: true })).toHaveAttribute("href", /about/);
  await expect(placed.locator(".section-slot-body, form, video, img, .slide")).toHaveCount(0);
});

test("switches a stock Hero body while preserving an authored headline and action", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Preserve Hero copy");
  const ribbon = page.getByRole("tab", { name: "Components", exact: true });
  await ribbon.click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  const modal = page.getByRole("dialog", { name: "Section library", exact: true });
  const choice = modal.getByRole("combobox", { name: "Hero composition", exact: true });
  await choice.selectOption("form");
  await modal.getByRole("button", { name: "Insert section", exact: true }).click();
  const hero = page.frameLocator("iframe.canvas:not(.template-preview-frame)").locator(".section-category-hero");
  const headline = hero.getByRole("heading");
  await headline.click();
  await page.getByRole("complementary", { name: "Inspector" }).getByRole("textbox", { name: "Text", exact: true }).fill("Keep this author’s welcome");
  const action = hero.getByRole("link", { name: "Explore", exact: true });
  const href = await action.getAttribute("href");
  await ribbon.click();
  await clickRibbonCommand(page, "section-arrangement", "Ready-made sections");
  await expect(choice).toHaveValue("form");
  await choice.selectOption("text");
  const sample = modal.frameLocator("iframe.template-preview-frame").locator(".section-category-hero");
  await expect(sample.getByRole("heading", { name: "Keep this author’s welcome" })).toBeVisible();
  await expect(sample.locator(".section-slot-body")).toHaveCount(0);
  await expect(hero.getByRole("textbox", { name: "Name", exact: true })).toBeDisabled();
  await modal.getByRole("button", { name: "Apply arrangement", exact: true }).press("Enter");
  await expect(hero.locator(".section-slot-body")).toHaveCount(0);
  await expect(headline).toHaveText("Keep this author’s welcome");
  await expect(action).toHaveAttribute("href", href!);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(hero.getByRole("textbox", { name: "Name", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(hero.locator(".section-slot-body")).toHaveCount(0);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(headline).toHaveText("Keep this author’s welcome");
  await expect(action).toHaveAttribute("href", href!);
  await expect(hero.locator(".section-slot-body")).toHaveCount(0);
});

test("a new Hero can open the cinematic gallery without uploading or inserting until a choice", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/");
  await createProject(page, "Cinematic discovery", "blank");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const baseline = canvas.getByText("Start building here.", { exact: true });
  const title = canvas.getByRole("heading", { name: "Title cinematic", exact: true });
  await expect(baseline).toBeVisible();
  let uploads = 0;
  let saves = 0;
  let motion = 0;
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && path.endsWith("/call/119752117")) uploads++;
    if (request.method() === "POST" && path.endsWith("/call/2022586983")) saves++;
    if (path.endsWith(".webm")) motion++;
  });
  const library = page.getByRole("dialog", { name: "Section library", exact: true });
  const patterns = page.getByRole("dialog", { name: "Hero patterns", exact: true });
  const launch = library.getByRole("button", { name: "Browse cinematic and other hero patterns", exact: true });
  const components = page.getByRole("tab", { name: "Components", exact: true });
  const command = page.locator('[data-command="section-library"]');
  await components.click();
  await command.press("Enter");
  const category = library.getByRole("combobox", { name: "Category", exact: true });
  await category.selectOption("faq");
  await expect(launch).toHaveCount(0);
  await category.selectOption("hero");
  await library.evaluate(dialog => dialog.setAttribute("data-focus-probe", "section-flow"));
  await launch.press("Enter");
  await expect(patterns.getByRole("button", { name: "Close", exact: true })).toBeFocused();
  await expect(patterns).toHaveAttribute("data-focus-probe", "section-flow");
  await expect(page.locator("dialog[open]")).toHaveCount(1);
  const choose = patterns.getByRole("button", { name: /^Test cinematic/ });
  await expect(choose).toBeVisible();
  await expect(library).toBeHidden();
  expect({ uploads, saves, motion }).toEqual({ uploads: 0, saves: 0, motion: 0 });
  await page.keyboard.press("Escape");
  await expect(patterns).toBeHidden();
  await expect(command).toBeFocused();
  await expect(title).toHaveCount(0);
  await expect(baseline).toBeVisible();
  expect({ uploads, saves, motion }).toEqual({ uploads: 0, saves: 0, motion: 0 });

  await command.press("Enter");
  await launch.press("Enter");
  await choose.press("Enter");
  await expect(patterns).toBeHidden();
  await expect(title).toHaveCount(1);
  const cinematic = canvas.locator('section[data-studiora="page:home/0"]');
  const video = cinematic.locator("video.studiora-background-video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(video).toBeHidden();
  const picture = cinematic.locator(".studiora-background-picture");
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((el) => getComputedStyle(el).backgroundImage)).not.toBe("none");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  expect(uploads).toBe(2);
  expect(saves).toBe(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(title).toHaveCount(0);
  await expect(baseline).toBeVisible();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(title).toHaveCount(1);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(title).toHaveCount(1);
  await expect(baseline).toBeVisible();
});

test("an edited Hero body stays visible once when switching the main composition", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Custom hero retention");
  const ribbon = page.getByRole("tab", { name: "Components", exact: true });
  const modal = page.getByRole("dialog", { name: "Section library", exact: true });
  const choice = modal.getByRole("combobox", { name: "Hero composition", exact: true });
  await ribbon.click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  await modal.getByText("Badge and secondary action", { exact: true }).click();
  await modal.getByRole("combobox", { name: "Secondary destination", exact: true }).selectOption("contact");
  await modal.getByRole("button", { name: "Insert section", exact: true }).click();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const hero = canvas.locator(".section-category-hero");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const body = hero.locator(".section-slot-body");
  for (const [initial, value] of [["Who you help", "We serve the university workshops"], ["What you do", "Bring your own print samples"]]) {
    await body.getByText(initial, { exact: true }).click();
    await inspector.getByRole("textbox", { name: "Text", exact: true }).fill(value);
    await expect(body.getByText(value, { exact: true })).toBeVisible();
  }
  const lead = hero.locator(".section-slot-lead");
  for (const [initial, value] of [["Introduce your work", "The open print workshop"], ["A clear idea, close to the people it serves.", "Learn how locally made posters take shape."]]) {
    await lead.getByText(initial, { exact: true }).click();
    await inspector.getByRole("textbox", { name: "Text", exact: true }).fill(value);
    await expect(lead.getByText(value, { exact: true })).toBeVisible();
  }
  const link = (name: string) => hero.getByRole("link", { name, exact: true });
  await expect(link("Explore")).toHaveAttribute("href", /about/);
  await expect(link("Contact")).toHaveAttribute("href", /contact/);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  let saves = 0;
  page.on("request", req => {
    if (req.method() === "POST" && new URL(req.url()).pathname.endsWith("/call/2022586983")) saves++;
  });
  await ribbon.click();
  await clickRibbonCommand(page, "section-arrangement", "Ready-made sections");
  await expect(choice).toBeEnabled();
  await choice.selectOption("text");
  const preview = modal.frameLocator("iframe.template-preview-frame").locator(".section-category-hero");
  await expect(modal.getByText("Your existing content stays below the new composition.", { exact: true })).toBeVisible();
  await expect(preview.getByText("We serve the university workshops", { exact: true })).toHaveCount(1);
  await expect(preview.locator(".section-slot-body")).toHaveCount(0);
  await expect(body.getByText("Bring your own print samples", { exact: true })).toBeVisible();
  expect(saves).toBe(0);
  await modal.getByRole("button", { name: "Apply arrangement", exact: true }).press("Enter");
  const retained = hero.locator(":scope > :not(.section-slot-lead, .section-slot-body, .section-slot-action)");
  await expect(body).toHaveCount(0);
  await expect(retained.getByText("We serve the university workshops", { exact: true })).toHaveCount(1);
  await expect(retained.getByText("Bring your own print samples", { exact: true })).toHaveCount(1);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  expect(saves).toBe(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(body.getByText("Bring your own print samples", { exact: true })).toBeVisible();
  await expect(retained).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(retained.getByText("Bring your own print samples", { exact: true })).toBeVisible();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(body).toHaveCount(0);
  await expect(retained.getByText("Bring your own print samples", { exact: true })).toHaveCount(1);
  await expect(link("Explore")).toHaveAttribute("href", /about/);
  await expect(link("Contact")).toHaveAttribute("href", /contact/);
  await expect(retained).toHaveCSS("grid-column-start", "1");
  await expect(retained).toHaveCSS("grid-column-end", "-1");

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exports = page.getByRole("dialog", { name: "Export as…" });
  for (const [format, artifact] of [[/^WordPress/, /wordpress-content-.*\.zip/], [/^Static HTML/, /html-site-.*\.zip/]] as const) {
    await exports.getByRole("radio", { name: format }).check();
    await exports.getByRole("button", { name: "Export", exact: true }).click();
    await expect(exports.getByText(artifact)).toBeVisible();
  }
});

test("explicit private Hero parking is durable and only a successful restore returns the body to the page", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Private hero tray");
  const ribbon = page.getByRole("tab", { name: "Components", exact: true });
  const modal = page.getByRole("dialog", { name: "Section library", exact: true });
  const open = async (command = "section-library") => {
    await ribbon.click();
    await clickRibbonCommand(page, command, "Ready-made sections");
  };
  const saved = page.getByText("All changes saved", { exact: true });
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const hero = canvas.locator(".section-category-hero");
  const title = "Notes for the print workshop";
  const dir = new URL(page.url()).searchParams.get("studio");
  const disk = async () => {
    const response = await page.request.post("/call/1548551897", { data: [dir] });
    expect(response.ok()).toBe(true);
    return (await response.json()).design;
  };

  await open();
  await modal.getByRole("button", { name: "Insert section", exact: true }).press("Enter");
  await hero.locator(".section-slot-body").getByText("Who you help", { exact: true }).click();
  await page.getByRole("complementary", { name: "Inspector" }).getByRole("textbox", { name: "Text", exact: true }).fill(title);
  await expect(saved).toBeVisible();
  const before = await disk();
  await open("section-arrangement");
  await modal.getByRole("combobox", { name: "Hero composition", exact: true }).selectOption("text");
  const preview = modal.frameLocator("iframe.template-preview-frame");
  const park = modal.getByRole("checkbox", { name: "Keep previous body in the private tray", exact: true });
  await expect(park).not.toBeChecked();
  await expect(preview.getByText(title, { exact: true })).toHaveCount(1);
  await park.press("Space");
  await expect(park).toBeChecked();
  await expect(preview.getByText(title, { exact: true })).toHaveCount(0);
  await expect(hero.getByText(title, { exact: true })).toHaveCount(1);
  expect(await disk()).toEqual(before);
  await modal.getByRole("radio", { name: "Lead on the left", exact: true }).check();
  await modal.getByRole("button", { name: "Apply arrangement", exact: true }).press("Enter");
  await expect(modal).toBeHidden();
  await expect(hero).toHaveClass(/section-frame-left/);
  await expect(canvas.getByText(title, { exact: true })).toHaveCount(0);
  const parked = await disk();
  expect(parked.revision).toBe(before.revision + 1);
  expect(parked.schema).toBe(2);
  expect(parked.editorTray).toHaveLength(1);
  expect(JSON.stringify(parked.editorTray[0].body)).toContain(title);
  expect(JSON.stringify(parked.pages)).not.toContain(title);

  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(hero.getByText(title, { exact: true })).toHaveCount(1);
  await expect(saved).toBeVisible();
  expect((await disk()).schema).toBe(2);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(canvas.getByText(title, { exact: true })).toHaveCount(0);
  await expect(saved).toBeVisible();
  const held = await disk();
  expect(held.editorTray).toEqual(parked.editorTray);
  await page.reload();
  await expect(canvas.getByText(title, { exact: true })).toHaveCount(0);
  await open();
  const tray = modal.getByRole("group", { name: "Private content tray", exact: true });
  await expect(tray.getByText(title, { exact: true })).toBeVisible();
  const restore = tray.getByRole("button", { name: "Restore to page", exact: true });
  let attempted = 0;
  await page.route("**/call/2022586983", route => { attempted++; return route.abort(); });
  await restore.press("Enter");
  await expect(modal.getByRole("alert")).toContainText("couldn’t verify");
  expect(attempted).toBe(1);
  await expect(restore).toBeEnabled();
  await expect(canvas.getByText(title, { exact: true })).toHaveCount(0);
  expect(await disk()).toEqual(held);
  await page.unroute("**/call/2022586983");
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/call/2022586983", async route => {
    await gate;
    await route.continue();
  });
  try {
    await restore.press("Enter");
    await expect(modal.getByRole("status")).toContainText("Saving the page and private tray");
    await expect(modal.getByRole("button", { name: "Close", exact: true })).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(modal).toBeVisible();
    await expect(restore).toBeDisabled();
    await expect(canvas.getByText(title, { exact: true })).toHaveCount(0);
    expect(await disk()).toEqual(held);
  } finally {
    release();
  }
  await expect(modal).toBeHidden();
  await expect(canvas.getByText(title, { exact: true })).toHaveCount(1);
  await expect(hero.getByText(title, { exact: true })).toHaveCount(0);
  const restored = await disk();
  expect(restored.revision).toBe(held.revision + 1);
  expect(restored.schema).toBe(2);
  expect(restored.editorTray ?? []).toEqual([]);
  await page.reload();
  await expect(canvas.getByText(title, { exact: true })).toHaveCount(1);
  await open();
  await expect(tray).toHaveCount(0);
});
