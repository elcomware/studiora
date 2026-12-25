import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("ribbon opens responsive styles in French and inserts rows into the visible post template", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Ribbon Controls");

  const canvas = page.frameLocator("iframe.canvas");
  await canvas.getByRole("heading", { name: "What we do" }).click();
  await page.keyboard.press("Control+c");
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("studiora.clipboard"))).toContain("What we do");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Pages", exact: true }).click();
  // Page tools are separate and leave the folded Inspector alone.
  await page.locator('[data-command="fold-inspector"]').click();
  await expect(page.locator("#pg-template")).toHaveCount(0);
  await page.locator('[data-command="page-settings"]').click();
  const pageSettings = page.getByRole("dialog", { name: "Page settings" });
  await expect(pageSettings.locator("#pg-template")).toBeVisible();
  await expect(page.locator("aside.inspector")).toBeHidden();
  await pageSettings.getByRole("button", { name: "Close", exact: true }).click();
  await page.locator('[data-command="page-template"]').click();
  await expect(pageSettings.locator("#pg-template")).toBeFocused();
  await page.keyboard.press("Escape");

  await ribbon.getByRole("tab", { name: "Posts", exact: true }).click();
  await page.locator('[data-command="post-templates"]').click();
  await page.locator('[data-command="post-view-single"]').click();
  await expect(canvas.getByRole("heading", { name: "A new season starts here", level: 1 })).toBeVisible();
  await page.keyboard.press("Control+v");
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  const singleRows = canvas.locator('.columns[data-studiora^="template:single/"]');
  const prior = await singleRows.count();
  await ribbon.getByRole("tab", { name: "Container", exact: true }).click();
  await page.locator('[data-command="container-add"]').click();
  await page.getByRole("dialog", { name: "Add container" }).locator('[data-container-choice="2"]').click();
  await expect(page.locator(".inspector #row-layout")).toBeFocused();
  await expect(singleRows).toHaveCount(prior + 1);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  await page.getByRole("tablist", { name: "Ruban" }).getByRole("tab", { name: "Mise en forme" }).click();
  await page.locator('.inspector [data-inspector-tab="content"]').click();
  const tablet = page.locator('.inspector [data-breakpoint="tablet"]');
  await expect(tablet).toBeHidden();
  await expect(tablet).toHaveAttribute("aria-pressed", "false");
  const openResponsiveStyles = async () => {
    const command = page.locator('[data-command="box-devices"]');
    if (!await command.isVisible()) {
      await page.getByRole("button", { name: "Par appareil", exact: true }).click();
    }
    await command.click();
  };
  await openResponsiveStyles();
  const allSizes = page.locator('.inspector [data-breakpoint="all"]');
  await expect(allSizes).toBeFocused();
  await expect(allSizes).toHaveAttribute("aria-pressed", "true");
  const mobile = page.locator('.inspector [data-breakpoint="mobile"]');
  await expect(mobile).toHaveAttribute("title", /Mobile uniquement \(moins de 600 px\).*Les valeurs héritées ne sont pas comptées/);
  await expect(mobile).toHaveAccessibleDescription(/Réglages propres à cet appareil/);
  await tablet.click();
  await expect(tablet).toHaveAttribute("aria-pressed", "true");
  await openResponsiveStyles();
  await expect(tablet).toBeFocused();
  await expect(tablet).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("tab", { name: "Conteneur", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter un conteneur…" }).click();
  const picker = page.getByRole("dialog", { name: "Ajouter un conteneur" });
  await expect(picker.getByRole("button", { name: "Ajouter un groupe horizontal" })).toBeVisible();
  await picker.getByRole("button", { name: "Fermer", exact: true }).click();
});

test("ribbon dialogs keep the selected element and the inspector's fold state", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Studio Dialogs");

  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" });
  await heading.click();
  const inspector = page.locator("aside.inspector");
  const selection = inspector.getByRole("heading", { name: "Heading" });
  await expect(selection).toBeVisible();
  await page.locator('[data-command="fold-inspector"]').click();
  await expect(inspector).toBeHidden();

  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Pages", exact: true }).click();
  const templateCommand = page.locator('[data-command="page-template"]');
  await templateCommand.click();
  const settings = page.getByRole("dialog", { name: "Page settings" });
  await expect(settings).toBeVisible();
  await expect(settings.locator("#pg-template")).toBeFocused();
  await expect(inspector).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);
  await expect(templateCommand).toBeFocused();
  await page.locator('[data-command="unfold-inspector"]').click();
  await expect(selection).toBeVisible();

  await page.keyboard.press("Control+k");
  const finder = page.getByRole("searchbox", { name: "Find a command" });
  await finder.fill("Page settings");
  await finder.press("Enter");
  await expect(settings).toBeVisible();
  const title = settings.getByLabel("Title", { exact: true });
  const originalTitle = await title.inputValue();
  await title.fill("");
  await expect(settings.getByRole("status")).toContainText("Not saved: fix the problems");
  await expect(settings.getByRole("alert")).not.toBeEmpty();
  await title.fill(originalTitle);
  await expect(settings.getByRole("status")).toContainText("All changes saved");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Pages", exact: true })).toBeFocused();

  await inspector.getByRole("tab", { name: "Appearance" }).click();
  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Editor" }).click();
  await page.locator('[data-command="inline-link"]').click();
  await expect(inspector.getByRole("tab", { name: "Content", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(inspector.getByLabel("Link address")).toBeVisible();


  await page.getByRole("tab", { name: "Menu", exact: true }).click();
  await page.locator('[data-command="menu-editor"]').click();
  const menu = page.getByRole("dialog", { name: "Menu items" });
  await menu.getByRole("button", { name: "+ New", exact: true }).click();
  const prompt = page.locator(".app-dialog");
  await expect(prompt.getByRole("textbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(prompt).toHaveCount(0);
  await expect(menu).toBeVisible();
  await menu.getByRole("button", { name: "Close", exact: true }).click();
  await expect(selection).toBeVisible();
});

test("container picker stays open until dismissal or choice and adds an undoable layout", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Container Picker");

  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  const rows = canvas.locator(".columns");
  const initial = await rows.count();
  const format = page.getByRole("tab", { name: "Format", exact: true });
  await expect(format).toHaveCount(0);

  await page.getByRole("tab", { name: "Container", exact: true }).click();
  const opener = page.getByRole("button", { name: "Add container…", exact: true });
  await expect(opener).toHaveAttribute("aria-haspopup", "dialog");
  await opener.click();
  const picker = page.getByRole("dialog", { name: "Add container" });
  await expect(picker.getByRole("button", { name: "Add stacked group" })).toBeVisible();
  await expect(picker.getByRole("button", { name: "Add horizontal group" })).toBeVisible();
  await expect(picker.getByRole("button", { name: "Add constrained group" })).toBeVisible();
  await expect(picker.getByRole("button", { name: "Add layout: Wide centre" })).toBeVisible();
  await expect(rows).toHaveCount(initial);
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(rows).toHaveCount(initial);

  await opener.click();
  await picker.getByRole("button", { name: "Add layout: Wide centre" }).click();
  await expect(picker).toBeHidden();
  await expect(rows).toHaveCount(initial + 1);
  const added = canvas.locator(".columns[data-studiora-selected]");
  await expect(added.locator(":scope > .column")).toHaveCount(3);
  await expect(added.locator(":scope > .column").nth(1)).toHaveAttribute("style", /--basis:\s*50%/);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(rows).toHaveCount(initial);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(rows).toHaveCount(initial + 1);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(rows).toHaveCount(initial + 1);

  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Elements", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add Heading", exact: true })).toBeVisible();
  await expect(format).toHaveCount(0);
  await canvas.getByRole("heading", { name: "What we do" }).click();
  await expect(format).toBeVisible();
});


test("adds a single icon and chooses the visual variant in the Inspector", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Icon variants");

  const frame = page.locator("iframe.canvas");
  const canvas = frame.contentFrame();
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  await frame.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforeIcon: el.contentDocument }));
  await page.locator('[data-command="fold-inspector"]').click();
  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Elements", exact: true }).click();
  const command = page.locator('[data-command="insert-icon"]');
  await expect(command).toHaveCount(1);
  await command.click();
  const element = canvas.locator(".icon[data-studiora-selected]");
  const glyph = element.locator("svg");
  const inspector = page.locator("aside.inspector");
  await expect(element).toHaveCount(1);
  await expect(inspector.getByRole("heading", { name: "Icon", exact: true })).toBeVisible();
  const star = await glyph.innerHTML();
  await inspector.getByText("Choose icon", { exact: true }).click();
  await expect(inspector.getByRole("radio", { name: "Star", exact: true })).toBeChecked();
  await inspector.getByRole("searchbox", { name: "Search icons" }).fill("hear");
  // Other icons with a heart match too, but nothing else does.
  await expect(inspector.getByRole("radio", { name: "Star", exact: true })).toHaveCount(0);
  await expect(inspector.getByRole("radio", { name: /hear|solidarity/i })).toHaveCount(await inspector.getByRole("radio").count());
  await inspector.getByText("Heart", { exact: true }).click();
  await expect(inspector.getByRole("radio", { name: "Heart", exact: true })).toBeChecked();
  await expect.poll(() => glyph.innerHTML()).not.toBe(star);
  await inspector.getByRole("button", { name: "Browse icon library" }).click();
  const library = page.getByRole("dialog", { name: "Icon library" });
  await library.getByLabel("Category").selectOption("shapes");
  await expect(library.getByRole("radio")).toHaveCount(4);
  await library.getByText("Wave", { exact: true }).click();
  await expect(library).toHaveCount(0);
  await expect(inspector.getByRole("textbox", { name: "Size", exact: true })).toBeVisible();
  await expect(inspector.getByLabel("Label (empty: decorative)", { exact: true })).toBeVisible();
  expect(await frame.evaluate((el: HTMLIFrameElement & { beforeIcon?: Document }) =>
    el.beforeIcon === el.contentDocument)).toBe(true);
});

test("ribbon folds like Office, with a temporary command overlay and Ctrl+F1", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Folded Ribbon");

  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const containers = ribbon.getByRole("tab", { name: "Container", exact: true });
  const panel = page.locator("#ribbon-panel");
  const collapse = page.getByRole("button", { name: "Collapse ribbon", exact: true });
  const expand = page.getByRole("button", { name: "Expand ribbon", exact: true });
  await expect(collapse).toHaveAttribute("aria-keyshortcuts", "Control+F1");
  await collapse.click();
  await expect(panel).toBeHidden();
  await expect(containers).toBeVisible();
  await expect(expand).toHaveAttribute("aria-expanded", "false");
  const tabs = (await page.locator(".ribbon-tabs").boundingBox())!;
  const workspace = (await page.locator(".workspace").boundingBox())!;
  const toggle = (await expand.boundingBox())!;
  const help = (await page.getByRole("button", { name: "Help", exact: true }).boundingBox())!;
  expect(workspace.y - (tabs.y + tabs.height)).toBeLessThanOrEqual(1);
  expect(toggle.y + toggle.height).toBeLessThanOrEqual(tabs.y + tabs.height);
  expect(help.x + help.width).toBeLessThanOrEqual(toggle.x);
  const canvas = page.locator("iframe.canvas");
  const canvasHeight = await canvas.boundingBox();

  await containers.click();
  await expect(panel.getByRole("button", { name: "Add container…" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Keep ribbon open", exact: true })).toHaveAttribute("aria-expanded", "true");
  expect((await canvas.boundingBox())?.height).toBeCloseTo(canvasHeight!.height, 0);
  expect((await page.locator(".workspace").boundingBox())?.y).toBe(workspace.y);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(containers).toBeFocused();

  await containers.click();
  await page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" }).click();
  await expect(panel).toBeHidden();
  await page.keyboard.press("Control+F1");
  await expect(panel).toBeVisible();
  await expect(collapse).toBeVisible();

  await containers.dblclick();
  await expect(panel).toBeHidden();
  await page.reload();
  await expect(expand).toBeVisible();
  await expect(panel).toBeHidden();

  await containers.click();
  await panel.getByRole("button", { name: "Add container…" }).click();
  const picker = page.getByRole("dialog", { name: "Add container" });
  await expect(picker).toBeVisible();
  await page.keyboard.press("Control+F1");
  await expect(picker).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(containers).toBeFocused();
});

test("imports an SVG icon pack without inserting SVG markup", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Imported icons");
  const canvas = page.frameLocator("iframe.canvas");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-icon"]').click();
  const inspector = page.locator("aside.inspector");
  await inspector.getByText("Choose icon", { exact: true }).click();
  await inspector.getByRole("button", { name: "Browse icon library" }).click();
  const library = page.getByRole("dialog", { name: "Icon library" });
  await library.locator('input[type="file"]').setInputFiles([
    { name: "ring-test.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" fill="purple"/></svg>') },
    { name: "square-test.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20"/></svg>') },
    { name: "not-static.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><image href="external.png"/></svg>') },
  ]);
  await expect(library.getByRole("alert")).toContainText("not-static.svg");
  await expect(library.getByLabel("Category")).toHaveValue("imported");
  await expect(library.getByRole("radio")).toHaveCount(2);
  await library.getByText("ring test", { exact: true }).click();
  const icon = canvas.locator(".icon[data-studiora-selected]");
  await expect(icon.locator("svg")).toHaveCount(0);
  await expect(icon.locator("img")).toHaveAttribute("src", /icon-ring-test[.]svg/);
  await expect.poll(() => icon.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(canvas.locator('.icon img[src*="icon-ring-test.svg"]')).toHaveCount(1);
});

test("ribbon tips follow mouse and keyboard without trapping focus or clipping", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Ribbon help proof");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Pages", exact: true }).click();
  const action = page.locator('[data-command="page-template"]');
  const tip = page.getByRole("tooltip");
  await action.hover();
  await expect(tip).toContainText(/page layout|page template/i);
  const box = await tip.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(6);
  expect(box!.x + box!.width).toBeLessThanOrEqual(1434);
  await tip.hover();
  await expect(tip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
  await ribbon.getByRole("tab", { name: "Pages", exact: true }).focus();
  await page.keyboard.press("Tab");
  await action.focus();
  await expect(tip).toBeVisible();
  await expect(action).toBeFocused();
  await action.press("Enter");
  await expect(page.getByRole("dialog", { name: "Page settings" })).toBeVisible();
  await expect(tip).toHaveCount(0);
});

test("an unavailable command says why to the keyboard and does nothing", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Unavailable command proof");
  await page.getByRole("tab", { name: "Pages", exact: true }).click();
  const remove = page.locator('[data-command="delete-page"]');
  await expect(remove).toBeDisabled();
  const before = page.locator('[data-command="page-settings"]');
  await before.focus();
  await page.keyboard.press("ArrowRight");
  await expect(remove).toBeFocused();
  await expect(page.getByRole("tooltip")).toContainText("The home page cannot be deleted");
  await page.keyboard.press("Enter");
  await remove.click({ force: true });
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
  // A name that says it all gets no tooltip that repeats it.
  await page.getByRole("tab", { name: "General", exact: true }).click();
  await expect(page.locator('[data-command="fonts"]')).not.toHaveAttribute("data-ribbon-tip");
  await expect(page.locator('[data-command="site-colors"]')).toHaveAttribute("data-ribbon-tip", "Site colours");
});

test("palette, width and spacing explain choices on demand", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/");
  await createProject(page, "Setting help proof");
  await page.getByRole("tab", { name: "General", exact: true }).click();
  for (const [command, advice] of [
    ["site-colors", /^Name a colour by its role/],
    ["widths", /^How wide text/],
    ["spacing", /^Named spaces/],
  ] as const) {
    await page.locator(`[data-command="${command}"]`).click();
    const dialog = page.getByRole("dialog");
    const note = dialog.getByText(advice);
    const help = dialog.getByRole("button", { name: "About this setting", exact: true });
    await expect(note).toHaveCount(1);
    await expect(note).toBeHidden();
    await help.press("Enter");
    await expect(note).toBeVisible();
    await help.press("Escape");
    await expect(help).toBeFocused();
    await expect(note).toBeHidden();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
  }
});
