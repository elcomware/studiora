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
    if (width === 1024) {
      await category.selectOption("cta");
      const cta = dialog.getByRole("combobox", { name: "Composition de l’appel à l’action", exact: true });
      await expect(cta).toHaveValue("standard");
      await cta.press("End");
      await expect(cta).toHaveValue("short");
      await expect(preview.contentFrame().locator(".section-category-cta .section-slot-body")).toHaveCount(0);
      await expect(preview.contentFrame().locator(".section-category-cta .section-slot-action a")).toHaveCount(1);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(main.locator(".studiora-section")).toHaveCount(0);
  }
});

test("a short CTA parks and restores only its previous body in a newer project", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await createProject(page, "CTA protected replacement");
  const ribbon = page.getByRole("tab", { name: "Components", exact: true });
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const section = canvas.locator(".section-category-cta");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const open = async (command: string) => {
    await ribbon.click();
    await clickRibbonCommand(page, command, "Ready-made sections");
  };
  await open("section-library");
  await dialog.getByRole("combobox", { name: "Category", exact: true }).selectOption("cta");
  await dialog.getByRole("button", { name: "Insert section", exact: true }).press("Enter");
  const lead = section.locator(".section-slot-lead");
  await lead.getByRole("heading").click();
  await inspector.getByRole("textbox", { name: "Text", exact: true }).fill("Book a studio visit");
  const body = section.locator(".section-slot-body");
  await body.getByText("What happens next", { exact: true }).click();
  const previous = "Bring a copy of your current brand guidelines.";
  await inspector.getByRole("textbox", { name: "Text", exact: true }).fill(previous);
  await section.getByRole("link", { name: "Explore", exact: true }).click();
  await inspector.getByRole("textbox", { name: "Label", exact: true }).fill("Reserve a visit");
  const link = section.getByRole("link", { name: "Reserve a visit", exact: true });
  const origin = await link.getAttribute("href");
  expect(origin).toBeTruthy();
  const saved = page.getByText("All changes saved", { exact: true });
  await expect(saved).toBeVisible();
  const dir = new URL(page.url()).searchParams.get("studio");
  const disk = async () => {
    const r = await page.request.post("/call/1548551897", { data: [dir] });
    expect(r.ok()).toBe(true);
    return (await r.json()).design;
  };
  // A real saved fixed divider upgrades the format. Parking and restoring
  // must not downgrade it, drop that feature, or touch its authored color.
  const baseline = await disk();
  const divider = { type: "separator", props: { dividerKind: "line", dividerFixedColor: "#2c3c76" } };
  baseline.pages[0].nodes.push(divider);
  const updated = await page.request.post("/call/2022586983", { data: [dir, baseline] });
  expect(updated.ok()).toBe(true);
  expect((await updated.json()).saved).toBe(true);
  await page.reload();
  await expect(link).toHaveAttribute("href", origin!);
  const before = await disk();
  expect(before.schema).toBe(17);
  expect(before.pages[0].nodes.at(-1)).toMatchObject(divider);
  await link.focus();
  await link.click();

  const stage = async () => {
    await open("section-arrangement");
    const composition = dialog.getByRole("combobox", { name: "Call-to-action composition", exact: true });
    await expect(composition).toHaveValue("standard");
    await composition.selectOption("short");
    const preview = dialog.frameLocator("iframe.template-preview-frame");
    await expect(preview.getByText(previous, { exact: true })).toHaveCount(1);
    const park = dialog.getByRole("checkbox", { name: "Keep previous body in the private tray", exact: true });
    await expect(park).not.toBeChecked();
    await park.press("Space");
    await expect(park).toBeChecked();
    await expect(preview.getByText(previous, { exact: true })).toHaveCount(0);
    await expect(preview.getByRole("heading", { name: "Book a studio visit", exact: true })).toBeVisible();
    await expect(preview.getByRole("link", { name: "Reserve a visit", exact: true })).toHaveAttribute("href", origin!);
    await expect(section.getByText(previous, { exact: true })).toHaveCount(1);
    expect(await disk()).toEqual(before);
  };
  await stage();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await disk()).toEqual(before);

  await stage();
  await dialog.getByRole("button", { name: "Apply arrangement", exact: true }).press("Enter");
  await expect(dialog).toBeHidden();
  await expect(canvas.getByText(previous, { exact: true })).toHaveCount(0);
  await expect(link).toHaveAttribute("href", origin!);
  const parked = await disk();
  expect(parked.revision).toBe(before.revision + 1);
  expect(parked.schema).toBe(17);
  expect(parked.pages[0].nodes.at(-1)).toMatchObject(divider);
  expect(parked.editorTray).toHaveLength(1);
  expect(JSON.stringify(parked.editorTray[0].body)).toContain(previous);

  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(body.getByText(previous, { exact: true })).toHaveCount(1);
  await expect(saved).toBeVisible();
  await page.getByRole("button", { name: "Redo", exact: true }).press("Enter");
  await expect(canvas.getByText(previous, { exact: true })).toHaveCount(0);
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(link).toHaveAttribute("href", origin!);
  await expect(lead.getByRole("heading", { name: "Book a studio visit", exact: true })).toBeVisible();
  await open("section-library");
  const tray = dialog.getByRole("group", { name: "Private content tray", exact: true });
  await expect(tray.getByText(previous, { exact: true })).toBeVisible();
  await tray.getByRole("button", { name: "Restore to page", exact: true }).press("Enter");
  await expect(dialog).toBeHidden();
  await expect(canvas.getByText(previous, { exact: true })).toHaveCount(1);
  await expect(link).toHaveAttribute("href", origin!);
  const restored = await disk();
  expect(restored.editorTray ?? []).toEqual([]);
  expect(restored.schema).toBe(17);
  expect(JSON.stringify(restored.pages[0].nodes)).toContain("#2c3c76");
});

test("explains an unavailable private tray while keeping the existing CTA photo on the page", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1366, height: 940 });
  await page.goto("/");
  await createProject(page, "CTA media retention");
  const dir = new URL(page.url()).searchParams.get("studio");
  expect(dir).toBeTruthy();
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="images"]').click();
  const media = page.getByRole("dialog", { name: "Images and videos" });
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 19;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#635243";
    ctx.fillRect(0, 0, 24, 19);
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  await media.getByLabel("Image or video files").setInputFiles({
    name: "studio-window.png", mimeType: "image/png", buffer: Buffer.from(png, "base64"),
  });
  await expect(media.getByRole("listitem").filter({ hasText: "studio-window.png" })).toBeVisible();
  await media.getByRole("button", { name: "Close", exact: true }).click();
  const read = async () => {
    const response = await page.request.post("/call/1548551897", { data: [dir] });
    expect(response.ok()).toBe(true);
    return (await response.json()).design;
  };
  const design = await read();
  const caption = "The afternoon light through the studio window";
  const photo = { type: "image", props: { src: "assets/studio-window.png", alt: "Studio window", caption } };
  design.pages[0].nodes.push({
    type: "group", props: { tag: "section", sectionCategory: "cta", sectionFrame: "stack" },
    children: [
      { type: "group", props: { sectionSlot: "lead" }, children: [{ type: "heading", props: { text: "Visit the print studio", level: "2" } }] },
      { type: "group", props: { sectionSlot: "body" }, children: [photo] },
      { type: "group", props: { sectionSlot: "action" }, children: [{ type: "button", props: { text: "About the studio", page: design.pages[1].id } }] },
    ],
  });
  const saved = await page.request.post("/call/2022586983", { data: [dir, design] });
  expect(saved.ok()).toBe(true);
  expect((await saved.json()).saved).toBe(true);
  await page.reload();
  const section = page.frameLocator("iframe.canvas:not(.template-preview-frame)").locator(".section-category-cta");
  const heading = section.getByRole("heading", { name: "Visit the print studio" });
  const image = section.getByRole("img", { name: "Studio window" });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(24);
  const before = await read();
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  const stage = async () => {
    await heading.click();
    await page.getByRole("tab", { name: "Components", exact: true }).click();
    await clickRibbonCommand(page, "section-arrangement", "Ready-made sections");
    const composition = dialog.getByRole("combobox", { name: "Call-to-action composition", exact: true });
    await composition.selectOption("short");
    await expect(composition).toHaveAccessibleDescription(/private tray is unavailable/i);
    await expect(dialog.getByRole("checkbox", { name: "Keep previous body in the private tray", exact: true })).toHaveCount(0);
    const preview = dialog.frameLocator("iframe.template-preview-frame");
    await expect(preview.getByRole("img", { name: "Studio window" })).toHaveCount(1);
    expect(await read()).toEqual(before);
  };
  await stage();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await read()).toEqual(before);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language", { exact: true }).selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer", exact: true }).click();
  await heading.click();
  await page.getByRole("tab", { name: "Composants", exact: true }).click();
  await clickRibbonCommand(page, "section-arrangement", "Sections prédéfinies");
  const french = page.getByRole("dialog", { name: "Bibliothèque de sections", exact: true });
  const frenchComposition = french.getByRole("combobox", { name: "Composition de l’appel à l’action", exact: true });
  await frenchComposition.selectOption("short");
  await expect(frenchComposition).toHaveAccessibleDescription(/la réserve privée n’est pas disponible/i);
  await expect(french.frameLocator("iframe.template-preview-frame").getByRole("img", { name: "Studio window" })).toHaveCount(1);
  expect(await read()).toEqual(before);
  await french.getByRole("button", { name: "Appliquer la disposition", exact: true }).press("Enter");
  await expect(french).toBeHidden();
  await expect(section.locator(".section-slot-body")).toHaveCount(0);
  await expect(image).toHaveCount(1);
  await expect(section.getByText(caption, { exact: true })).toHaveCount(1);
  await expect(section.getByRole("link", { name: "About the studio" })).toHaveAttribute("href", /about/);
  await expect(page.getByText("Toutes les modifications sont enregistrées", { exact: true })).toBeVisible();
  expect((await read()).editorTray ?? []).toEqual([]);
  await page.getByRole("button", { name: "Annuler", exact: true }).press("Enter");
  await expect(section.locator(".section-slot-body").getByRole("img", { name: "Studio window" })).toHaveCount(1);
  await page.getByRole("button", { name: "Rétablir", exact: true }).press("Enter");
  await expect(section.locator(".section-slot-body")).toHaveCount(0);
  await expect(page.getByText("Toutes les modifications sont enregistrées", { exact: true })).toBeVisible();
  await page.reload();
  await expect(image).toHaveCount(1);
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(24);
  expect((await read()).editorTray ?? []).toEqual([]);

  await page.getByRole("button", { name: "Fichier", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Préférences/ }).click();
  await page.getByLabel("Langue de l’interface", { exact: true }).selectOption("en");
  await page.getByRole("dialog", { name: "Preferences" }).getByRole("button", { name: "Close" }).click();
  for (const [label, artifact] of [[/^Static HTML/, /html-site-.*\.zip/], [/^WordPress/, /wordpress-content-.*\.zip/]] as const) {
    await page.getByRole("button", { name: "File", exact: true }).click();
    await page.getByRole("menuitem", { name: /^Export…/ }).click();
    const exports = page.getByRole("dialog", { name: "Export as…" });
    await exports.getByRole("radio", { name: label }).check();
    await exports.getByRole("button", { name: "Export", exact: true }).click();
    await expect(exports.getByText(artifact)).toBeVisible();
    await page.keyboard.press("Escape");
  }
  const guest = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const published = await guest.newPage();
    await published.goto("/__e2e__/cta-media-retention/");
    const card = published.locator("section.section-category-cta");
    await expect(card.getByRole("heading", { name: "Visit the print studio" })).toHaveCount(1);
    await expect(card.getByText(caption, { exact: true })).toHaveCount(1);
    await expect.poll(() => card.getByRole("img", { name: "Studio window" }).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(24);
    await expect(card.locator(".section-slot-body")).toHaveCount(0);
    await card.getByRole("link", { name: "About the studio" }).click();
    await expect(published).toHaveURL(/about/);
    expect(await published.locator("main").getByRole("heading").count()).toBeGreaterThan(0);
  } finally {
    await guest.close();
  }
});

test("previews and inserts connected, native number markers in new Steps sections", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1366, height: 940 });
  await page.goto("/");
  await createProject(page, "Connected Steps section");
  const ribbon = page.getByRole("tab", { name: "Components", exact: true });
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  const live = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const prep = async () => {
    await ribbon.click();
    await clickRibbonCommand(page, "section-library", "Ready-made sections");
    await dialog.getByRole("combobox", { name: "Category", exact: true }).selectOption("steps");
    await dialog.getByRole("button", { name: "Phone preview", exact: true }).click();
    const frame = dialog.locator("iframe.template-preview-frame");
    await expect(frame).toHaveCSS("width", "390px");
    const list = frame.contentFrame().locator(".section-category-steps ol");
    await expect(list).toHaveClass(/studiora-steps-circle/);
    const items = list.locator(":scope > li");
    await expect(items).toHaveText(["Get in touch", "Agree on a plan", "Start the work"]);
    const decoration = await items.evaluateAll(rows => rows.map(row => ({
      marker: getComputedStyle(row, "::before").content,
      connector: getComputedStyle(row, "::after").content,
    })));
    expect(decoration.every(row => row.marker.includes("counter(list-item"))).toBe(true);
    expect(decoration.map(row => row.connector)).toEqual(['""', '""', "none"]);
    await expect(live.locator(".section-category-steps")).toHaveCount(0);
  };
  await prep();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(live.locator(".section-category-steps")).toHaveCount(0);
  await prep();
  await dialog.getByRole("button", { name: "Insert section", exact: true }).press("Enter");
  await expect(dialog).toBeHidden();
  const list = live.locator(".section-category-steps ol");
  await expect(list).toHaveClass(/studiora-steps-circle/);
  await expect(list.locator(":scope > li")).toHaveCount(3);
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(list).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).press("Enter");
  await expect(list).toHaveClass(/studiora-steps-circle/);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(list).toHaveClass(/studiora-steps-circle/);
  await expect(list.locator(":scope > li")).toHaveText(["Get in touch", "Agree on a plan", "Start the work"]);

  const section = live.locator(".section-category-steps");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const review = inspector.getByRole("button", { name: "Keep this text", exact: true });
  await list.getByText("Get in touch", { exact: true }).click();
  await inspector.getByRole("textbox", { name: "Text", exact: true }).fill("Share a workshop brief");
  for (const label of ["How it works", "Guide visitors from the first step to the outcome.", "Agree on a plan", "Start the work"]) {
    await section.getByText(label, { exact: true }).click();
    await review.press("Enter");
    await expect(review).toHaveCount(0);
  }
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exports = page.getByRole("dialog", { name: "Export as…" });
  for (const [label, artifact] of [[/^Static HTML/, /html-site-.*\.zip/], [/^WordPress/, /wordpress-content-.*\.zip/]] as const) {
    await exports.getByRole("radio", { name: label }).check();
    await exports.getByRole("button", { name: "Export", exact: true }).click();
    await expect(exports.getByText(artifact)).toBeVisible();
  }
  const publicContext = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 820 } });
  try {
    const guest = await publicContext.newPage();
    await guest.goto("/__e2e__/connected-steps/");
    const exported = guest.locator(".section-category-steps ol.studiora-steps-circle");
    await expect(exported.locator(":scope > li")).toHaveText(["Share a workshop brief", "Agree on a plan", "Start the work"]);
    await expect.poll(() => exported.locator(":scope > li").first().evaluate(row => getComputedStyle(row, "::after").content)).toBe('""');
  } finally {
    await publicContext.close();
  }
});
