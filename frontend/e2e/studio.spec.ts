import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { clickRibbonCommand, openRegion } from "./fixtures/ribbon";
import { exerciseLibraryDuringSave, exerciseSavedLibraryBrowsing, exerciseSavedLibraryGap } from "./fixtures/saved-library";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test.use({ actionTimeout: 15_000 });
// Only these scenarios write to the shared, installation-wide fixture library.
// Keep them in one file and sequential even if the runner enables full parallelism.
test.describe.configure({ mode: "default" });

// The M1 path in a real browser engine against the real Go API:
// New Project → Studio → select on the canvas → edit → autosave →
// invalid edit is refused and fixed → add page → undo → Export as.
test("create a website, design it in Studio and export it", async ({ page }) => {
  // The whole walk through Studio is one test (one project, one browser);
  // it has grown with every ribbon wave, and on a machine shared with the
  // CMS gates it took up to 300 s. Each step keeps its own short timeout.
  test.setTimeout(420_000);
  // Exercise expanded commands here; the responsive ribbon suite covers popup access.
  await page.setViewportSize({ width: 2400, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Welcome to Studiora", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Restaurant/ })).toBeVisible();

  // New project is one decision screen; changing starters shows one real preview.
  await page.getByRole("button", { name: "New project" }).first().click();
  await expect(page.getByRole("radio", { name: "Website", exact: true })).toBeChecked();
  const platform = page.getByLabel("Preview and default export", { exact: true });
  await expect(platform).toHaveValue("wordpress");
  await expect(platform.getByRole("option", { name: "Drupal", exact: true })).toBeEnabled();
  await expect(platform.getByRole("option", { name: /Coming in M9/ })).toBeDisabled();
  const starter = page.getByRole("radiogroup", { name: "Starting point", exact: true });
  for (const name of ["Blank", "Basic site", "One page", "Side menu", "Business", "Agency", "Portfolio", "Restaurant"])
    await expect(starter.getByRole("radio", { name, exact: true })).toHaveCount(1);
  await starter.getByRole("radio", { name: "Restaurant", exact: true }).check();
  const starterCover = page.locator(".setup-window img");
  await expect.poll(() => starterCover.evaluateAll(images => images.map(image => (image as HTMLImageElement).naturalWidth))).toEqual([1280]);
  await starter.getByRole("radio", { name: "Basic site", exact: true }).check();
  const create = page.getByRole("button", { name: "Create and open editor", exact: true });
  await expect(create).toBeDisabled();
  await page.getByLabel("Project name", { exact: true }).fill("E2E Bakery");
  await page.getByRole("button", { name: "Choose folder…", exact: true }).click();
  await expect(page.locator(".setup-destination code", { hasText: "e2e-bakery" })).toBeVisible();
  await create.click();

  await expect(page).toHaveURL(/\/\?studio=/);
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(page.context().pages()).toHaveLength(1);
  const canvas = page.frameLocator("iframe.canvas");
  const tool = page.locator("dialog.studio-tool-dialog[open]");
  const closeTool = () => tool.getByRole("button", { name: "Close", exact: true }).click();
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();

  // Click-to-select on the canvas opens the inspector for that node.
  await canvas.getByRole("heading", { name: "What we do" }).click();
  await expect(page.locator(".inspector h3", { hasText: "Heading" })).toBeVisible();
  // Metadata belongs below the page name, not on the icon's centerline.
  // The selected text block is nested: its own icon and label must align
  // without losing the indentation that identifies its parent.
  const describedNode = page.locator(".editor-page-structure .outline-row-card:has(.outline-node-meta)").first();
  const describedRow = describedNode.locator("button.row");
  const nodeMeta = describedNode.locator(".outline-node-meta");
  await expect(describedRow).toHaveAccessibleDescription(/element|row|column|cell|grid|section|stack|×/i);
  await expect.poll(async () => (await nodeMeta.boundingBox())?.height ?? 0).toBeLessThanOrEqual(1);
  await describedRow.focus();
  await expect.poll(async () => (await nodeMeta.boundingBox())?.height ?? 0).toBeGreaterThan(10);
  const pageRow = page.locator('.editor-outline-pages [aria-current="page"]');
  const selectedNode = page.locator('.editor-page-structure .outline-nodes .outline-nodes [aria-current="true"]');
  for (const row of [pageRow, selectedNode]) {
    const icon = row.locator(".outline-label svg");
    const label = row.locator(".outline-clip");
    await expect(icon).toBeVisible({ timeout: 3000 });
    await expect(icon).toHaveAttribute("aria-hidden", "true");
    const glyph = (await icon.boundingBox())!;
    const title = (await label.boundingBox())!;
    expect(Math.abs(glyph.y + glyph.height / 2 - (title.y + title.height / 2))).toBeLessThanOrEqual(0.5);
    expect(glyph.x + glyph.width).toBeLessThan(title.x);
    await row.evaluate((element) => element.setAttribute("dir", "rtl"));
    const rtlGlyph = (await icon.boundingBox())!;
    const rtlTitle = (await label.boundingBox())!;
    expect(Math.abs(rtlGlyph.y + rtlGlyph.height / 2 - (rtlTitle.y + rtlTitle.height / 2))).toBeLessThanOrEqual(0.5);
    expect(rtlTitle.x + rtlTitle.width).toBeLessThan(rtlGlyph.x);
    await row.evaluate((element) => element.removeAttribute("dir"));
  }
  const outlinePageTitle = (await pageRow.locator(".outline-clip").boundingBox())!;
  const pageMeta = (await pageRow.locator("..").locator(".outline-page-meta").boundingBox())!;
  expect(pageMeta.y).toBeGreaterThanOrEqual(outlinePageTitle.y + outlinePageTitle.height);
  expect(Math.abs(pageMeta.x - outlinePageTitle.x)).toBeLessThanOrEqual(0.5);
  const text = page.getByRole("textbox", { name: "Text", exact: true });
  await expect(text).toHaveText("What we do");
  const compactInspector = page.getByRole("complementary", { name: "Inspector" });
  const panelTop = (await compactInspector.boundingBox())!.y;
  const tabsTop = (await compactInspector.getByRole("tablist").boundingBox())!.y;
  expect(tabsTop - panelTop, "selection context leaves room for actual properties").toBeLessThan(95);
  await expect(selectedNode.locator(".outline-clip")).toHaveText("What we do");
  await expect(selectedNode).toHaveAccessibleName("Heading: What we do");
  const toolbar = page.locator(".outline-page-toolbar");
  await expect(toolbar.getByRole("button", { name: "Add page", exact: true })).toBeVisible();
  await expect(toolbar.getByRole("button", { name: "Page regions", exact: true })).toHaveCount(0);
  await expect(pageRow.locator(".outline-current-check")).toBeVisible();
  await expect(pageRow).toHaveCSS("border-inline-start-width", "0px");

  // Found in the native window: the rich-text field looked like plain text.
  await expect(text).toHaveCSS("border-top-style", "solid");
  await expect(text).toHaveCSS("background-color", "rgb(255, 255, 255)");

  // The canvas updates even while the real disk save is held. An ordinary
  // edit must never navigate the iframe or replace its document/unchanged DOM.
  const iframe = page.locator("iframe.canvas");
  await iframe.evaluate((frame: HTMLIFrameElement) => {
    Object.assign(frame, { beforeEditDocument: frame.contentDocument, beforeEditNav: frame.contentDocument?.querySelector("nav") });
  });
  let releaseSave!: () => void;
  const saveHeld = new Promise<void>((resolve) => (releaseSave = resolve));
  await page.route("**/call/2022586983", async (route) => {
    await saveHeld;
    await route.continue();
  }, { times: 1 });
  try {
    await text.fill("Fresh bread daily");
    await expect(canvas.getByRole("heading", { name: "Fresh bread daily" })).toBeVisible({ timeout: 2_000 });
    await expect(page.getByText("All changes saved")).not.toBeVisible();
    expect(await iframe.evaluate((frame: HTMLIFrameElement & { beforeEditDocument?: Document; beforeEditNav?: Element }) =>
      frame.contentDocument === frame.beforeEditDocument && frame.contentDocument?.querySelector("nav") === frame.beforeEditNav,
    )).toBe(true);
  } finally {
    releaseSave();
  }
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await iframe.evaluate((frame: HTMLIFrameElement & { beforeEditDocument?: Document }) =>
    frame.contentDocument === frame.beforeEditDocument,
  )).toBe(true);

  // An invalid edit is refused with the problem, then fixed.
  await text.fill("");
  await expect(page.getByText("Not saved: fix the problems")).toBeVisible();
  await expect(page.locator(".inspector .banner.error")).toContainText('needs "text"');
  await text.fill("Fresh bread, every morning");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Fresh bread, every morning" })).toBeVisible();

  // Links on the canvas select instead of navigating.
  await canvas.getByRole("link", { name: "Get in touch" }).click();
  await expect(page.locator(".inspector h3", { hasText: "Button" })).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Fresh bread, every morning" })).toBeVisible();

  // Add a page (draft), see it on the canvas, then undo it.
  // Studio asks in its own dialog, not a browser popup (both shells).
  page.on("dialog", (d) => {
    throw new Error(`unexpected browser popup: ${d.message()}`);
  });
  await page.locator(".editor-outline-pages").getByRole("button", { name: "Add page", exact: true }).click();
  const ask = page.getByRole("dialog", { name: "Add page" });
  await ask.getByRole("textbox").fill("Never added");
  await ask.press("Escape");
  await expect(ask).toBeHidden();
  await expect(page.locator(".pages").getByText("Never added")).toHaveCount(0);
  await page.locator(".editor-outline-pages").getByRole("button", { name: "Add page", exact: true }).click();
  await ask.getByRole("textbox").fill("Opening hours");
  await ask.getByRole("button", { name: "Add page" }).click();
  await expect(page.locator(".pages").getByRole("button", { name: "Opening hours", exact: true })).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.getByText("Start writing…")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".pages").getByRole("button", { name: "Opening hours", exact: true })).toHaveCount(0);
  await expect(page.getByText("All changes saved")).toBeVisible();

  // Permanent task tabs and deliberate entry into contextual region tools.
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await expect(page.getByRole("button", { name: "File", exact: true })).toHaveAttribute("aria-haspopup", "dialog");
  const permanent = ["General", "Container", "Elements", "Components", "Pages", "Posts", "Menu", "Regions"] as const;
  const regions = ["Body", "Header", "Slideshow", "Sidebar", "Footer"] as const;
  for (const name of permanent) await expect(ribbon.getByRole("tab", { name, exact: true })).toBeVisible();
  for (const name of regions) await expect(ribbon.getByRole("tab", { name, exact: true })).toHaveCount(0);
  await expect(ribbon.getByRole("tab", { name: "Widget areas", exact: true })).toHaveCount(0);
  for (const name of ["Format", "Editor", "Table Design", "Table Layout"])
    await expect(ribbon.getByRole("tab", { name, exact: true })).toHaveCount(0);

  for (const name of permanent) {
    await ribbon.getByRole("tab", { name, exact: true }).click();
    await expect(page.locator(".ribbon-panel .cmd").first()).toBeVisible();
    await expect(page.locator(".ribbon-panel .cmd.unavailable"), name).toHaveCount(0);
  }
  for (const name of regions) {
    await openRegion(page, name);
    await expect(page.locator(".ribbon-panel .cmd").first()).toBeVisible();
    await expect(page.locator(".ribbon-panel .cmd.unavailable"), name).toHaveCount(0);
  }

  // Region tabs carry TemplateToaster's Background, Layout and Effects
  // groups: each selects the region's box and opens that style field.
  await openRegion(page, "Header");
  await expect(page.locator('.ribbon-group[aria-label="Layout"] .cmd-stack .cmd.small')).toHaveCount(4);
  await page.locator('[data-command="header-box-bg"]').click();
  await expect(page.locator(".inspector h3", { hasText: "Group" })).toBeVisible();
  await expect(page.locator('.inspector [id^="st-background"]').first()).toBeFocused();
  await page.locator('[data-command="header-box-padding"]').click();
  await expect(page.locator('.inspector [id^="st-padding"]').first()).toBeFocused();
  // Container: the template's content slot, its width and its box.
  await ribbon.getByRole("tab", { name: "Container" }).click();
  await page.locator('[data-command="select-container"]').click();
  await expect(page.locator(".inspector h3", { hasText: "Page content" })).toBeVisible();
  await page.locator('[data-command="container-box-shadow"]').click();
  await expect(page.locator('.inspector [id^="st-shadow"]').first()).toBeFocused();

  // The atlas look, read from computed styles against the values measured
  // from docs/reference: light ribbon, purple FILE tab, grey uppercase
  // 12px tabs, flat 2px commands, grey 11px captions, light-blue hover,
  // icons in several hues, device tabs at the bottom left.
  const css = (sel: string, prop: string) =>
    page
      .locator(sel)
      .first()
      .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
  expect(await css(".ribbon-file", "background-color")).toBe("rgb(26, 35, 126)");
  expect(await css(".ribbon-file", "color")).toBe("rgb(255, 255, 255)");
  expect(await css(".ribbon-tabs", "background-color")).toBe("rgb(255, 255, 255)");
  expect(await css(".ribbon", "background-color")).toBe("rgb(248, 248, 248)");
  const plainTab = '.ribbon-tabs [role="tab"]:not(.ribbon-file)';
  expect(await css(plainTab, "text-transform")).toBe("uppercase");
  expect(await css(plainTab, "font-size")).toBe("12px");
  expect(await css(plainTab, "font-weight")).toBe("400");
  expect(await css(".cmd", "border-radius")).toBe("2px");
  expect(await css(".cmd", "font-size")).toBe("12px");
  expect(await css(".ribbon-group h4", "font-size")).toBe("11px");
  expect(await css(".ribbon-group h4", "color")).toBe("rgb(86, 100, 118)");
  expect(await css(".ribbon-group", "border-right-color")).toBe("rgb(225, 225, 225)");
  expect(await css(".studio", "font-family")).toMatch(/^"Segoe UI"/);
  await page.locator('[data-command="select-container"]').hover();
  await expect(page.locator('[data-command="select-container"]')).toHaveCSS("background-color", "rgb(238, 241, 246)");
  await openRegion(page, "Header");
  const hues = await page
    .locator(".ribbon-panel .cmd .icon")
    .evaluateAll((els) => new Set(els.map((e) => getComputedStyle(e).color)).size);
  const stage = (await page.locator(".stage").boundingBox())!;
  const desktopTab = (await page.locator(".device-tabs button").first().boundingBox())!;
  expect(desktopTab.x - stage.x).toBeLessThan(24);
  expect(desktopTab.y).toBeGreaterThan(stage.y + stage.height - 40);

  expect(hues).toBeGreaterThanOrEqual(6);
  // Icons are full colour: filled shapes under the outline, not one hue.
  await expect(page.locator('[data-command="header-box-bg"] .icon-fill')).toHaveCount(1);

  // Side panels fold to a thin rail from their headers, and the canvas
  // takes the width; a command that needs the inspector unfolds it.
  const before = (await page.locator(".canvas-stage").boundingBox())!.width;
  await page.locator('[data-command="fold-pages"]').click();
  await page.locator('[data-command="fold-inspector"]').click();
  await expect(page.locator("aside.pages")).toBeHidden();
  await expect(page.locator("aside.inspector")).toBeHidden();
  await expect(page.getByRole("complementary", { name: "Page outline (folded)" })).toBeVisible();
  expect((await page.locator(".canvas-stage").boundingBox())!.width).toBeGreaterThan(before + 400);
  await page.locator('[data-command="header-box-padding"]').click();
  await expect(page.locator("aside.inspector")).toBeVisible();
  await expect(page.locator('.inspector [id^="st-padding"]').first()).toBeFocused();
  await page.locator('[data-command="unfold-pages"]').click();
  await expect(page.locator("aside.pages")).toBeVisible();

  // The outline names pages, article layouts and shared parts, with a search;
  // the trees inside templates and parts are in Pages › Templates and parts.
  await expect(page.locator("aside.pages summary")).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Find a page" }).fill("abo");
  await expect(page.locator("aside.pages .editor-outline-pages .tree .row")).toHaveCount(1);
  await expect(page.getByRole("searchbox", { name: "Find an element" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Find a page" }).fill("");
  await ribbon.getByRole("tab", { name: "Pages", exact: true }).click();
  await page.locator('[data-command="templates-parts"]').click();
  const structure = page.getByRole("dialog", { name: "Templates and parts" });
  await expect(structure.getByRole("heading", { name: "Templates and parts" })).toBeVisible();
  const headerScope = structure.getByRole("button", { name: "Header", exact: true });
  await expect(headerScope).toHaveAttribute("aria-expanded", "true");
  await headerScope.click();
  await expect(headerScope).toHaveAttribute("aria-expanded", "false");
  await headerScope.click();
  await expect(structure.getByRole("group", { name: "Header" }).locator(".outline-node-meta").first()).toContainText(/elements?/);
  await structure.getByRole("group", { name: "Header" }).getByRole("button", { name: "Group", exact: true }).click();
  await expect(page.locator(".inspector .editor-inspector-path, .inspector h3").first()).toBeVisible();

  // Rulers in page pixels and guides, each switched on and off; a click
  // on a ruler adds a guide, double-click removes it; they persist.
  await page.locator(".device-tabs button").first().click();
  await expect(page.locator(".ruler-x")).toBeVisible();
  await expect(page.locator(".ruler-y")).toBeVisible();
  const rx = (await page.locator(".ruler-x").boundingBox())!;
  const scale = Number(await page.locator("iframe.canvas").getAttribute("data-scale"));
  await page.mouse.click(rx.x + 400 * scale, rx.y + 9);
  await expect(page.locator(".guide-x")).toHaveCount(1);
  const at = Number((await page.locator(".guide-x").getAttribute("data-guide"))!.split(":")[1]);
  expect(Math.abs(at - 400)).toBeLessThanOrEqual(2);
  const ry = (await page.locator(".ruler-y").boundingBox())!;
  await page.mouse.click(ry.x + 9, ry.y + 120);
  await expect(page.locator(".guide-y")).toHaveCount(1);
  await expect(page.locator('[data-command="toggle-guides"]')).toContainText("Guides (2)");
  await page.locator('[data-command="toggle-guides"]').click();
  await expect(page.locator(".guide")).toHaveCount(0);
  await page.locator('[data-command="toggle-guides"]').click();
  await expect(page.locator(".guide")).toHaveCount(2);
  await page.locator(".guide-y").dblclick();
  await expect(page.locator(".guide")).toHaveCount(1);
  await page.locator('[data-command="toggle-rulers"]').click();
  await expect(page.locator(".ruler")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(page.locator(".guide-x")).toHaveCount(1);
  await expect(page.locator(".ruler")).toHaveCount(0);
  await ribbon.getByRole("tab", { name: "View", exact: true }).click();
  await page.locator('[data-command="view-clear-guides"]').click();
  // Preview right to left (R24): the canvas only; the design is unchanged.
  await page.locator('[data-command="view-rtl"]').click();
  await expect(canvas.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator('[data-command="view-rtl"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-command="view-rtl"]').click();
  await expect(canvas.locator("html")).not.toHaveAttribute("dir", "rtl");
  await expect(page.locator(".guide")).toHaveCount(0);
  await page.locator('[data-command="toggle-rulers"]').click();

  // General › Site colours opens its own dialog.
  await ribbon.getByRole("tab", { name: "General" }).click();
  await page.locator('[data-command="site-colors"]').click();
  await expect(page.getByRole("dialog", { name: "Site colours" })).toBeVisible();
  await closeTool();

  // Header › Select header selects the header part's container.
  await openRegion(page, "Header");
  await page.locator('[data-command="select-header"]').click();
  await expect(page.locator(".inspector h3", { hasText: "Group" })).toBeVisible();
  const selectionDetails = page.locator(".inspector .editor-inspector-context");
  await expect(selectionDetails.locator(".editor-inspector-path")).toBeHidden();
  await selectionDetails.locator("summary").click();
  await expect(selectionDetails.locator(".editor-inspector-path")).toBeVisible();
  await expect(selectionDetails.locator(".editor-inspector-path")).toContainText("Part: Header");

  // Elements › Heading inserts after the selection; Format then edits it.
  const added = canvas.getByRole("heading", { name: "Heading", exact: true });
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-heading"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(added).toHaveCount(1);
  await expect(ribbon.getByRole("tab", { name: "Editor" })).toBeVisible();
  await ribbon.getByRole("tab", { name: "Format" }).click();
  await expect(page.locator('[data-command="box-padding"]')).toBeEnabled();
  await page.locator('[data-command="duplicate"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(added).toHaveCount(2);
  await page.locator('[data-command="delete"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(added).toHaveCount(1);
  // Undo and redo.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(added).toHaveCount(2);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(added).toHaveCount(1);
  await added.click();
  await ribbon.getByRole("tab", { name: "Format" }).click();
  await page.locator('[data-command="delete"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(added).toHaveCount(0);

  // The command finder (Ctrl+K) finds commands on any tab, and says when
  // an unbuilt one comes. It is not in the ribbon.
  await expect(page.locator(".ribbon").getByRole("searchbox")).toHaveCount(0);
  await page.keyboard.press("Control+k");
  const search = page.getByRole("dialog", { name: "Find a command" }).getByRole("searchbox", { name: "Find a command" });
  await search.fill("scroll to top");
  await expect(page.getByRole("option", { name: /Scroll to top/ })).not.toContainText("Coming");
  await search.fill("site colours");
  await search.press("Enter");
  await expect(search).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Site colours" })).toBeVisible();
  await closeTool();

  // General › Fonts: the heading font follows the choice on the canvas.
  const inspector = page.locator(".inspector");
  const freshHeading = canvas.getByRole("heading", { name: "Fresh bread, every morning" });
  await ribbon.getByRole("tab", { name: "General" }).click();
  await page.locator('[data-command="fonts"]').click();
  await tool.getByLabel("Headings", { exact: true }).selectOption({ label: "Same as body text" });
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("font-family", /system-ui/);
  await tool.getByLabel("Headings", { exact: true }).selectOption({ label: "Serif" });
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("font-family", /Georgia/);
  // A font in use cannot be removed. A bundled font uses the existing
  // stack as fallback and loads from the preview's own asset endpoint.
  await expect(tool.getByRole("button", { name: "Remove Serif" })).toBeDisabled();
  const serif = tool.locator(".token-block").filter({ has: page.getByLabel("Serif local font") });
  const fontBytes = Buffer.from(readFileSync(new URL("./fixtures/studio-fixture.woff2.b64", import.meta.url), "utf8"), "base64");
  await serif.getByLabel("Font files").setInputFiles({ name: "Studio Fixture.woff2", mimeType: "font/woff2", buffer: fontBytes });
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(serif.getByLabel("Serif local font")).toHaveValue("studio-fixture.woff2");
  await expect(freshHeading).toHaveCSS("font-family", /Studiora heading/);
  const loadedFont = await freshHeading.evaluate(async (heading) => {
    const fonts = heading.ownerDocument.fonts;
    return (await fonts.load('400 22px "Studiora heading"', "A")).map((face) => face.status);
  });
  expect(loadedFont).toContain("loaded");
  await serif.getByLabel("Serif local font").selectOption("");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("font-family", /Georgia/);
  await closeTool();

  // Body › Colour: the page background follows the chosen site colour.
  await openRegion(page, "Body");
  await page.locator('[data-command="body-bg"]').click();
  await tool.getByLabel("Background", { exact: true }).selectOption({ label: "Muted" });
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("body")).toHaveCSS("background-color", "rgb(244, 244, 245)");
  await tool.getByLabel("Background", { exact: true }).selectOption({ label: "Base" });
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await closeTool();

  // General › Content width: an invalid width is refused, then fixed.
  await ribbon.getByRole("tab", { name: "General" }).click();
  await page.locator('[data-command="widths"]').click();
  await tool.getByLabel("Content width", { exact: true }).fill("wide");
  await expect(page.getByText("Not saved: fix the problems")).toBeVisible();
  await tool.getByLabel("Content width", { exact: true }).fill("760px");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await closeTool();

  // Format › Box: padding for all sizes, a tablet-and-up override, and a
  // spacing size from General › Spacing scale. The canvas follows each.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Format" }).click();
  await page.locator('[data-command="box-padding"]').click();
  const padAll = page.locator('.inspector [id="st-padding"]');
  await expect(padAll).toBeFocused();
  await padAll.fill("40px");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("padding-top", "40px");
  await page.locator('[data-command="box-devices"]').click();
  const tabletStyles = inspector.getByRole("button", { name: "Tablet", exact: true });
  await tabletStyles.click();
  await expect(tabletStyles).toHaveAttribute("aria-pressed", "true");
  await page.locator('.inspector [id="st-padding@tablet"]').fill("8px");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("padding-top", "8px");
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile" }).click();
  await expect(freshHeading).toHaveCSS("padding-top", "40px");
  await page.locator(".device-tabs").getByRole("button", { name: "Desktop" }).click();
  await expect(freshHeading).toHaveCSS("padding-top", "8px");
  // Hidden on desktop: dimmed on the canvas so it stays selectable.
  await inspector.getByRole("button", { name: "Desktop" }).click();
  await page.locator('[data-command="box-hidden"]').click();
  await page.locator('.inspector [id="st-hidden@desktop"]').uncheck();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("opacity", "0.35");
  await page.locator('.inspector [id="st-hidden@desktop"]').check();
  await expect(freshHeading).toHaveCSS("opacity", "1");
  await inspector.getByRole("button", { name: "Tablet" }).click();
  await page.locator('.inspector [id="st-padding@tablet"]').fill("");
  // A spacing size: add it, use it, and it cannot be removed while used.
  await ribbon.getByRole("tab", { name: "General" }).click();
  await page.locator('[data-command="spacing"]').click();
  await tool.getByRole("button", { name: "+ Add space" }).click();
  await expect(tool.getByLabel("Small space", { exact: true })).toHaveValue("0.5rem");
  await closeTool();

  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Format" }).click();
  await page.locator('[data-command="box-padding"]').click();
  // Dialogs preserve the selected heading and its last responsive context.
  await inspector.locator('.style-editor [data-breakpoint="all"]').click();
  await page.locator('.inspector [id="st-padding"]').fill("small");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("padding-top", "8px");
  await ribbon.getByRole("tab", { name: "General" }).click();
  await page.locator('[data-command="spacing"]').click();
  await expect(tool.getByRole("button", { name: "Remove Small" })).toBeDisabled();
  await tool.getByLabel("Small space", { exact: true }).fill("1rem");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("padding-top", "16px");
  await closeTool();

  // General › Headings: an element default reaches every heading; a
  // heading's own style still wins.
  await page.locator('[data-command="el-headings"]').click();
  await expect(tool.getByRole("tablist", { name: "Element" }).getByRole("tab", { name: "All headings" })).toHaveAttribute("aria-selected", "true");
  await tool.locator("summary", { hasText: /^Text$/ }).click();
  await page.locator('.studio-tool-dialog').getByRole("group", { name: "Case", exact: true }).getByRole("button", { name: "Uppercase", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("text-transform", "uppercase");
  await page.locator('.studio-tool-dialog').getByRole("group", { name: "Case", exact: true }).getByRole("button", { name: "Uppercase", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("text-transform", "none");
  await closeTool();

  // Menu › Menu items: a link added and nested shows on the canvas as a
  // submenu of the header menu, then goes away when removed.
  const submenuLink = canvas.locator(".menu .menu-bar li ul a", { hasText: "Our team" });
  await ribbon.getByRole("tab", { name: "Menu" }).click();
  await page.locator('[data-command="menu-editor"]').click();
  await expect(page.getByRole("dialog", { name: "Menu items" })).toBeVisible();
  await tool.getByRole("button", { name: "+ Add link" }).click();
  await tool.getByLabel("Label of New link", { exact: true }).fill("Our team");
  await tool.getByLabel("Link of Our team", { exact: true }).selectOption({ label: "Page: About" });
  await tool.getByRole("button", { name: "Nest Our team", exact: true }).click();
  await expect(tool.getByRole("list", { name: "Submenu of Contact" })).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(submenuLink).toHaveCount(1);
  await expect(submenuLink).toHaveAttribute("href", /about/);
  await closeTool();

  // S7: change a real existing submenu into a mega panel and back.
  const megaMenu = page.locator('[data-command="menu-mega"]');
  await megaMenu.click();
  await expect(megaMenu).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".menu-bar .studiora-mega-panel a", { hasText: "Our team" })).toHaveAttribute("href", /about/);
  await megaMenu.click();
  await expect(megaMenu).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".menu-bar .studiora-mega-panel")).toHaveCount(0);
  await page.locator('[data-command="menu-editor"]').click();
  await tool.getByRole("searchbox", { name: "Find a link" }).fill("Our team");
  await tool.getByRole("button", { name: "Our team", exact: true }).click();
  await tool.getByRole("button", { name: "Remove link: Our team", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(submenuLink).toHaveCount(0);
  await closeTool();

  // Elements › Images: upload an image into the project, insert it on the
  // page, and see it on the canvas. A used image cannot be deleted.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=",
    "base64",
  );
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="images"]').click();
  await expect(page.getByRole("dialog", { name: "Images and videos" })).toBeVisible();
  await tool
    .getByLabel("Image or video files")
    .setInputFiles({ name: "Shop Front.png", mimeType: "image/png", buffer: png });
  const tile = tool.getByRole("list", { name: "Project files" }).getByRole("listitem").filter({ hasText: "shop-front.png" });
  await expect(tile).toBeVisible();
  await expect(tile.locator("img")).toHaveJSProperty("naturalWidth", 2);
  await tile.getByRole("button", { name: "Insert shop-front.png" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  const shown = canvas.locator('img[src$="assets/shop-front.png"]');
  await expect(shown).toHaveJSProperty("naturalWidth", 2);
  await expect(page.locator(".inspector h3", { hasText: "Image" })).toBeVisible();
  await expect(inspector.getByRole("combobox", { name: "Image", exact: true })).toHaveValue("shop-front.png");
  // Delete the image element, then the file, which is no longer used.
  await inspector.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(shown).toHaveCount(0);
  // Body › Image: the uploaded file behind every page.
  await openRegion(page, "Body");
  await page.locator('[data-command="body-image"]').click();
  await tool.locator("#body-backgroundImage").selectOption("shop-front.png");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("body")).toHaveCSS("background-image", /assets\/shop-front\.png/);
  await tool.locator("#body-backgroundImage").selectOption("");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("body")).toHaveCSS("background-image", "none");
  await closeTool();
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="images"]').click();
  await expect(tile).toContainText("unused");
  await tile.getByRole("button", { name: "Delete shop-front.png" }).click();
  await page.getByRole("alertdialog", { name: "Delete shop-front.png?" }).getByRole("button", { name: "Delete" }).click();
  await expect(tile).toHaveCount(0);
  await closeTool();

  // Video upload: the Video element's own field takes a WebM, which plays
  // on the canvas from design/assets; images fields never list it.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await page.locator('[data-command="insert-video"]').click();
  // A new video has no file yet, so it saves once the file is chosen.
  await inspector.getByLabel("Video files").setInputFiles({
    name: "Hero Clip.webm",
    mimeType: "video/webm",
    buffer: readFileSync(new URL("./fixtures/clip.webm", import.meta.url)),
  });
  await expect(page.getByText("All changes saved")).toBeVisible();
  const clip = canvas.locator('video[src$="assets/hero-clip.webm"]');
  await expect(clip).toHaveCount(1);
  await expect.poll(() => clip.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(1);
  await expect(clip).toHaveJSProperty("videoWidth", 16);
  await inspector.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.locator('[data-command="images"]').click();
  const clipTile = tool.getByRole("listitem").filter({ hasText: "hero-clip.webm" });
  // The inserted video above uses its actual file; the gallery remains lightweight.
  await expect(clipTile.locator(".asset-placeholder")).toBeVisible();
  await expect(clipTile.locator("video")).toHaveCount(0);
  await expect(clipTile.getByRole("button", { name: "Insert hero-clip.webm" })).toBeVisible();
  await clipTile.getByRole("button", { name: "Delete hero-clip.webm" }).click();
  await page.getByRole("alertdialog", { name: "Delete hero-clip.webm?" }).getByRole("button", { name: "Delete" }).click();
  await expect(clipTile).toHaveCount(0);
  await closeTool();

  // Header (R4): sticky header, tagline, social icons and a logo.
  await openRegion(page, "Header");
  await page.locator('[data-command="sticky"]').click();
  await expect(page.locator('[data-command="sticky"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".part.is-sticky")).toHaveCSS("position", "sticky");
  await page.locator('[data-command="tagline"]').click();
  await tool.getByLabel("Tagline text").fill("Baked before sunrise");
  await tool.getByRole("button", { name: "Show it in the header" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".site-tagline")).toHaveText("Baked before sunrise");
  await page.locator('[data-command="social"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("a.social-link.is-instagram")).toHaveAttribute("href", "https://instagram.com/");
  await expect(canvas.locator("a.social-link.is-instagram")).toContainText("Instagram");
  await page.locator('[data-command="logo"]').click();
  await inspector.getByRole("combobox", { name: "Image", exact: true }).selectOption({ label: "Web address…" });
  await inspector.getByLabel("Image web address").fill("https://example.com/logo.png");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("a.site-logo img")).toHaveAttribute("src", "https://example.com/logo.png");

  // Menu (R5): the menu collapses behind a button on every width, then
  // only on phones again.
  await ribbon.getByRole("tab", { name: "Menu" }).click();
  await page.locator('[data-command="menu-overlay"]').click();
  await expect(page.locator("#f-overlay")).toBeFocused();
  await page.locator("#f-overlay").selectOption({ label: "Always" });
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("nav.menu details.menu-overlay summary")).toBeVisible();
  await expect(canvas.locator("nav.menu .menu-bar")).toHaveCount(0);
  await page.locator("#f-overlay").selectOption({ label: "On phones" });
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("nav.menu .menu-bar")).toBeVisible();

  // Menu › Presets (R17): Bar draws the menu in the inverted base colours
  // on the canvas; Plain takes it back. Position opens the header presets.
  await page.locator('[data-command="menu-presets"]').click();
  const menuPresetList = page.getByRole("radiogroup", { name: "Menu presets" });
  const menuBg = await canvas.locator("nav.menu").evaluate((e) => getComputedStyle(e).backgroundColor);
  await menuPresetList.getByRole("radio", { name: /Bar/ }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(menuPresetList.getByRole("radio", { name: /Bar/ })).toHaveAttribute("aria-checked", "true");
  await expect(canvas.locator("nav.menu")).not.toHaveCSS("background-color", menuBg);
  await menuPresetList.getByRole("radio", { name: /Plain/ }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("nav.menu")).toHaveCSS("background-color", menuBg);
  await closeTool();
  await page.locator('[data-command="menu-position"]').click();
  await expect(page.getByRole("radiogroup", { name: "Header presets" })).toBeVisible();

  await closeTool();
  // Footer (R7): a copyright line with this year.
  await openRegion(page, "Footer");
  await page.locator('[data-command="copyright"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".copyright")).toHaveText(`© ${new Date().getFullYear()} E2E Bakery`);
  // Footer › Typography (R17): the footer's text weight, which the
  // copyright inherits.
  await page.locator('[data-command="footer-box-weight"]').click();
  await expect(page.locator('[id="st-fontWeight"]')).toBeFocused();
  await page.locator('[id="st-fontWeight"]').selectOption("700");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".copyright")).toHaveCSS("font-weight", "700");
  await page.locator('[id="st-fontWeight"]').selectOption("");
  await expect(page.getByText("All changes saved")).toBeVisible();

  // Website settings (R15, S5): custom CSS reaches the canvas, and the
  // language becomes the page's lang. Both are cleared again.
  await ribbon.getByRole("tab", { name: "General" }).click();
  await page.locator('[data-command="custom-css"]').click();
  await expect(page.locator("#site-css")).toBeFocused();
  await page.locator("#site-css").fill(".site-title { letter-spacing: 3px; }");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".site-title").first()).toHaveCSS("letter-spacing", "3px");
  await page.locator("#site-css").fill("");
  await tool.getByRole("tab", { name: "Language", exact: true }).click();
  await page.locator("#site-language").fill("fr");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(":root")).toHaveAttribute("lang", "fr");
  await page.locator("#site-language").fill("");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".site-title").first()).not.toHaveCSS("letter-spacing", "3px");

  await closeTool();
  // Region depth (R16, S5): a texture on the page, and the header laid
  // over what follows it.
  await openRegion(page, "Body");
  await page.locator('[data-command="body-texture"]').click();
  await expect(page.locator("#body-texture")).toBeFocused();
  await page.getByRole("group", { name: "Texture", exact: true }).getByRole("button", { name: "Dots", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("body")).toHaveCSS("background-image", /data:image\/svg\+xml/);
  await page.getByRole("group", { name: "Texture", exact: true }).getByRole("button", { name: "Dots", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await closeTool();
  await openRegion(page, "Header");
  await page.locator('[data-command="header-overlay"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(page.locator('[data-command="header-overlay"]')).toHaveAttribute("aria-pressed", "true");
  await expect(canvas.locator(".studiora-header-overlay")).toHaveCount(1);
  await page.locator('[data-command="header-overlay"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".studiora-header-overlay")).toHaveCount(0);

  // Body › Scroll to top (R2): a back-to-top button on every page.
  await openRegion(page, "Body");
  await page.locator('[data-command="to-top"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(page.locator('[data-command="to-top"]')).toHaveAttribute("aria-pressed", "true");
  await expect(canvas.locator('a.to-top[href="#"]')).toHaveCSS("position", "fixed");

  // Header and footer presets (R4, R7): the header is laid out again,
  // centred, with every piece kept; the footer gets three columns.
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "header-presets", "Site parts");
  const headerPresets = page.getByRole("radiogroup", { name: "Header presets" });
  await headerPresets.locator('[data-preset="centred"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(headerPresets.locator('[data-preset="centred"]')).toHaveAttribute("aria-checked", "true");
  await expect(canvas.locator("header.is-stack")).toHaveCount(1);
  await expect(canvas.locator("header.is-stack .site-tagline")).toHaveText("Baked before sunrise");
  await expect(canvas.locator("header.is-stack nav.menu")).toHaveCount(1);
  await expect(canvas.locator("a.social-link.is-instagram")).toHaveCount(1);
  await headerPresets.locator('[data-preset="social"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("header.is-row a.social-link.is-instagram")).toHaveCount(1);
  await closeTool();
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "footer-presets", "Site parts");
  await page.getByRole("radiogroup", { name: "Footer presets" }).locator('[data-preset="columns"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("footer .columns > .column")).toHaveCount(3);
  await expect(canvas.locator("footer .copyright")).toHaveText(`© ${new Date().getFullYear()} E2E Bakery`);

  await closeTool();
  // Region content (R17): each region tab adds the atlas's Image, Text
  // area, Video (and credit, social icons in the footer) into its region.
  await openRegion(page, "Footer");
  await page.locator('[data-command="footer-credit"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("footer").getByRole("link", { name: "your name" })).toBeVisible();
  await page.locator('[data-command="footer-social"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("footer .social-links")).toHaveCount(1);
  await openRegion(page, "Header");
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await clickRibbonCommand(page, "header-add-text", "Header elements");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("header").getByText("Write something…")).toBeVisible();
  const headerSelectionDetails = page.locator(".inspector .editor-inspector-context");
  await expect(headerSelectionDetails.locator(".editor-inspector-path")).toBeHidden();
  await headerSelectionDetails.locator("summary").click();
  await expect(headerSelectionDetails.locator(".editor-inspector-path")).toBeVisible();
  await expect(headerSelectionDetails.locator(".editor-inspector-path")).toContainText("Part: Header");

  // Elements › More (R8): a list and a table, inserted after the heading.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-list"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("ul.list li")).toHaveText(["First point", "Second point"]);
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await page.locator('[data-command="insert-table"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("figure.table th").first()).toHaveText("Day");
  // Table (R18): rows and columns around the selected cell.
  await canvas.locator("figure.table td", { hasText: "Monday" }).click();
  await ribbon.getByRole("tab", { name: "Table Layout", exact: true }).click();
  await page.locator('[data-command="row-below"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("figure.table tr")).toHaveCount(3);
  await canvas.locator("figure.table td", { hasText: "Monday" }).click();
  await page.locator('[data-command="col-right"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("figure.table tr").first().locator("th, td")).toHaveCount(3);
  await page.locator('[data-command="col-remove"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("figure.table tr").first().locator("th, td")).toHaveCount(2);
  await page.locator('[data-command="select-table"]').click();
  await ribbon.getByRole("tab", { name: "Format" }).click();
  await page.locator('[data-command="delete"]').click();
  await canvas.locator("ul.list li").first().click();
  await page.locator('[data-command="select-parent"]').click();
  await expect(page.locator(".inspector h3", { hasText: "List" })).toBeVisible();
  await page.locator('[data-command="delete"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("ul.list, figure.table")).toHaveCount(0);

  // Editor (R9): bold and link a word of the heading; the canvas shows the
  // formatting, and the heading keeps its plain words.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Editor" }).click();
  // Editor › Paragraph (R18): alignment, pressed while it applies.
  await page.locator('[data-command="align-center"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("text-align", "center");
  await expect(page.locator('[data-command="align-center"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-command="align-center"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(page.locator('[data-command="align-center"]')).toHaveAttribute("aria-pressed", "false");
  const selectWord = (word: string) =>
    page.locator("#f-text").evaluate((el, w) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const i = (n.textContent ?? "").indexOf(w);
        if (i < 0) continue;
        (el as HTMLElement).focus();
        const r = document.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + w.length);
        const sel = window.getSelection()!;
        sel.removeAllRanges();
        sel.addRange(r);
        return;
      }
      throw new Error(`no ${w}`);
    }, word);
  await selectWord("bread");
  await page.locator('[data-command="bold"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading.locator("strong")).toHaveText("bread");
  await selectWord("morning");
  await page.locator('[data-command="inline-link"]').click();
  await inspector.getByLabel("Link address").fill("https://example.com/hours");
  await inspector.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading.locator("a")).toHaveAttribute("href", "https://example.com/hours");
  await expect(freshHeading).toHaveText("Fresh bread, every morning");
  // S6 (R18): underline a word and colour another with a site colour; the
  // canvas draws them with the colour preset class.
  await selectWord("Fresh");
  await page.locator('[data-command="underline"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading.locator("u")).toHaveText("Fresh");
  await selectWord("every");
  await page.locator('[data-command="inline-colour"]').click();
  await inspector.getByRole("group", { name: "Colour of the selected words" }).getByRole("button").first().click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading.locator("span.has-inline-color")).toHaveText("every");
  await expect(freshHeading).toHaveText("Fresh bread, every morning");

  // Content (R6): the home page's template shows the page title, then
  // hides it; Rows and cells adds a row whose cells are re-laid.
  await ribbon.getByRole("tab", { name: "Pages", exact: true }).click();
  const pageTitle = page.locator('[data-command="page-title"]');
  await expect(pageTitle).toHaveAttribute("aria-pressed", "false");
  await pageTitle.click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(pageTitle).toHaveAttribute("aria-pressed", "true");
  await expect(canvas.locator("h1.page-title")).toHaveCount(1);
  await pageTitle.click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("h1.page-title")).toHaveCount(0);
  // The heading sits in a row: Cells selects that row and re-lays it.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Container", exact: true }).click();
  const rowsCmd = page.locator('[data-command="rows"]');
  await expect(rowsCmd).toHaveText("Select row");
  await rowsCmd.click();
  await expect(page.locator(".inspector h3", { hasText: "Columns" })).toBeVisible();
  await expect(page.locator("#row-layout")).toBeFocused();
  await expect(page.locator('#row-layout [data-layout="2"]')).toHaveAttribute("aria-checked", "true");
  const services = canvas.locator(".columns", { hasText: "Why us" });
  await page.locator('#row-layout [data-layout="3"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(services.locator(".column")).toHaveCount(3);
  await page.locator('#row-layout [data-layout="2"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(services.locator(".column")).toHaveCount(2);
  await expect(services.locator(".column").last()).toContainText("Why us");
  // With nothing selected, the shared picker adds a row at the end of the page.
  await page
    .locator(".inspector")
    .getByRole("button", { name: "Clear selection", exact: true })
    .click();
  await expect(rowsCmd).toBeDisabled();
  await page.locator('[data-command="container-add"]').click();
  await page.getByRole("dialog", { name: "Add container" }).locator('[data-container-choice="2"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  const newRow = canvas.locator(".columns[data-studiora-selected]");
  await expect(newRow.locator(":scope > .column")).toHaveCount(2);
  const row = canvas.locator(`[data-studiora="${await newRow.getAttribute("data-studiora")}"]`);
  await page.locator('#row-layout [data-layout="25-50-25"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(row.locator(".column")).toHaveCount(3);
  await expect(row.locator(".column").nth(1)).toHaveAttribute("style", /--basis:\s*50%/);
  await page.locator(".inspector").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(row).toHaveCount(0);

  // Slideshow (R11): two slides after the heading, then a fade transition.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "insert-slideshow", "Ready-made sections");
  await openRegion(page, "Slideshow");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".studiora-slideshow .slide")).toHaveCount(2);
  await expect(canvas.locator(".studiora-slideshow .slideshow-dots a")).toHaveCount(2);
  await page.locator('[data-command="slide-transition"]').click();
  const slideInspector = page.locator(".inspector");
  const playback = slideInspector.getByRole("tabpanel", { name: "Motion", exact: true });
  await expect(playback.locator("#f-transition")).toBeFocused();
  await expect(slideInspector.locator("#f-dots")).toBeHidden();
  await playback.getByText("Playback", { exact: true }).click();
  await expect(playback.locator("#f-transition")).toBeHidden();
  await page.locator('[data-command="slide-transition"]').click();
  await expect(playback.locator("#f-transition")).toBeFocused();
  await page.locator("#f-transition").selectOption("fade");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".studiora-slideshow")).toHaveClass(/has-fade/);
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  const addSlideText = page.locator('[data-command="slideshow-add-text"]');
  await expect(addSlideText).toBeDisabled();
  await expect(addSlideText).toHaveAccessibleDescription(/Manage slides/);
  await addSlideText.hover();
  await expect(page.locator(".ribbon-tip")).toContainText("Use Manage slides to edit a slide");
  await openRegion(page, "Slideshow");
  await page.locator('[data-command="select-slideshow"]').click();
  const slideList = page.getByRole("region", { name: "Slides", exact: true });
  await slideList.locator('[data-row="1"] [data-part="name"]').click();
  await slideList.getByRole("button", { name: "Edit on canvas", exact: true }).click();
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await clickRibbonCommand(page, "slideshow-add-text", "Slideshow elements");
  await openRegion(page, "Slideshow");
  await expect(page.getByText("All changes saved")).toBeVisible();
  const authoredSlides = canvas.locator(".studiora-slideshow > .slides > .slide");
  await expect(authoredSlides.nth(1).getByText("Write something…")).toHaveCount(1);
  await expect(authoredSlides.nth(0).getByText("Write something…")).toHaveCount(0);
  // Position (R17): into the header, so every page shows it, then back to
  // the top of this page.
  await page.locator('[data-command="slide-place-header"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(page.locator('[data-command="slide-place-header"]')).toHaveAttribute("aria-pressed", "true");
  await expect(canvas.locator('.studiora-slideshow[data-studiora^="part:"]')).toHaveCount(1);
  await page.locator('[data-command="slide-place-page"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(page.locator('[data-command="slide-place-page"]')).toHaveAttribute("aria-pressed", "true");
  await expect(canvas.locator('.studiora-slideshow[data-studiora^="part:"]')).toHaveCount(0);
  await expect(canvas.locator(".studiora-slideshow")).toHaveCount(1);

  // Sidebar (R10): the page's template gets a sidebar, moved left and narrowed.
  await openRegion(page, "Sidebar");
  await expect(page.locator('[data-command="sidebar-left"]')).toBeDisabled();
  await page.locator('[data-command="open-sidebar-insert"]').click();
  await clickRibbonCommand(page, "sidebar", "Site parts");
  await openRegion(page, "Sidebar");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".with-sidebar aside.sidebar")).toHaveCount(1);
  await page.locator('[data-command="sidebar-left"]').click();
  await expect(page.locator('[data-command="sidebar-left"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".with-sidebar")).toHaveClass(/sidebar-left/);
  await page.locator('[data-command="sidebar-width"]').click();
  await tool.locator('[id^="sb-width-"]').fill("18rem");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".with-sidebar")).toHaveAttribute("style", /--sidebar-width:\s*18rem/);

  await closeTool();
  // Widget area (R12): an area for widgets in the new sidebar.
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "widget-area", "Widget areas");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("aside.sidebar .area")).toHaveCount(1);
  // Rows of areas (atlas screens 12 and 25): three cells next to the new
  // area, each a widget area of its own.
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "area-row-3", "Row of areas");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("aside.sidebar .area")).toHaveCount(4);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("aside.sidebar .area")).toHaveCount(1);
  // A vertical menu in the sidebar (atlas screen 16), with its own style.
  await openRegion(page, "Sidebar");
  await page.locator('[data-command="sidebar-menu"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("aside.sidebar nav.menu")).toHaveCount(1);
  await page.locator('[data-command="sidebar-menu-style"]').click();
  await expect(page.locator('[id="st-background"]')).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator("aside.sidebar nav.menu")).toHaveCount(0);
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();

  // File covers the workspace: commands on the left, recent projects
  // or the selected item's details on the right.
  const panel = page.locator("#ribbon-panel");
  for (const name of ["Export as…", "Live preview", "Export…"]) await expect(panel.getByRole("button", { name })).toHaveCount(0);
  const fileButton = page.getByRole("button", { name: "File", exact: true });
  await fileButton.click();
  await expect(page.locator(".ribbon-file")).toHaveAttribute("aria-expanded", "true");
  const file = page.getByRole("dialog", { name: "File" });
  // A recent project can start with the same word as a File command.
  const fileCommands = file.locator(".file-backstage-sidebar");
  for (const name of [
    "New project",
    "Open project",
    "Save",
    "Export…",
    "Find a command",
    "History",
    "Project info",
    "Preferences",
    "Help",
    "About Studiora",
  ])
    await expect(fileCommands.getByRole("menuitem", { name: new RegExp(`^${name}`) })).toBeVisible();
  await expect(file.getByRole("button", { name: "Close project", exact: true })).toBeVisible();
  await expect(file.getByRole("region", { name: "Recent projects" })).toBeVisible();
  await expect(fileCommands.getByRole("menuitem", { name: /^Save/ })).toContainText("All changes saved");
  await file.getByRole("menuitem", { name: /^Project info/ }).click();
  await expect(file.getByRole("region", { name: "Project info" }).getByText("design/site.json")).toBeVisible();
  await expect(file.getByRole("region", { name: "Project info" }).getByRole("definition").filter({ hasText: "E2E Bakery" })).toBeVisible();
  await file.getByRole("menuitem", { name: /^Help/ }).click();
  await expect(file.getByRole("region", { name: "Help" }).getByText("Find a command")).toBeVisible();
  await file.getByRole("menuitem", { name: /^About Studiora/ }).click();
  await expect(file.getByRole("region", { name: "About Studiora" })).toContainText(/Studiora \d+\.\d+\.\d+/);
  // The atlas "?" at the end of the tab row opens File on Help; File itself opens on Recent.
  await page.keyboard.press("Escape");
  await expect(file).toHaveCount(0);
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await expect(file.getByRole("region", { name: "Help" }).getByText("Find a command")).toBeVisible();
  await page.keyboard.press("Escape");
  await fileButton.click();
  await expect(file.getByRole("region", { name: "Recent projects" })).toBeVisible();
  // Preferences (atlas screen 27) is a dialog; what it sets is kept.
  await file.getByRole("menuitem", { name: /^Preferences/ }).click();
  await expect(file).toHaveCount(0);
  const prefs = page.getByRole("dialog", { name: "Preferences" });
  await prefs.getByLabel("Save after an edit").selectOption("1500");
  await prefs.getByLabel("Ask before deleting a page").uncheck();
  await prefs.getByRole("button", { name: "Close" }).click();
  await expect(prefs).toHaveCount(0);
  await fileButton.click();
  await file.getByRole("menuitem", { name: /^Preferences/ }).click();
  await expect(prefs.getByLabel("Save after an edit")).toHaveValue("1500");
  await expect(prefs.getByLabel("Ask before deleting a page")).not.toBeChecked();
  await prefs.getByLabel("Save after an edit").selectOption("600");
  await prefs.getByLabel("Ask before deleting a page").check();
  await page.keyboard.press("Escape");
  await expect(prefs).toHaveCount(0);
  await fileButton.click();
  // The finder opens from the menu too; Escape closes each.
  await file.getByRole("menuitem", { name: /^Find a command/ }).click();
  await expect(file).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Find a command" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Find a command" })).toHaveCount(0);
  await fileButton.click();
  await page.keyboard.press("Escape");
  await expect(file).toHaveCount(0);
  // File is a modal workspace. Back returns to the canvas and restores focus.
  await fileButton.click();
  await page.getByRole("dialog", { name: "File", exact: true }).getByRole("button", { name: "Back", exact: true }).click();
  await expect(file).toHaveCount(0);
  await expect(fileButton).toBeFocused();

  // History (R22, atlas screen 36): keep a version, change the design,
  // restore the version; the design it replaced is kept, and can be deleted.
  await fileButton.click();
  await file.getByRole("menuitem", { name: /^History/ }).click();
  const history = file.getByRole("region", { name: "History" });
  await expect(history.getByText("No versions kept yet.")).toBeVisible();
  await history.getByRole("button", { name: "Keep this version…" }).click();
  const named = page.getByRole("dialog", { name: "Name this version" });
  await named.getByRole("textbox").fill("With the widget area");
  await named.getByRole("button", { name: "Keep" }).click();
  const versions = history.getByRole("list", { name: "Versions" });
  await expect(versions.getByRole("listitem")).toHaveCount(1);
  await expect(versions).toContainText("With the widget area");
  await page.keyboard.press("Escape");
  await expect(file).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(canvas.locator("aside.sidebar .area")).toHaveCount(0);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await fileButton.click();
  await file.getByRole("menuitem", { name: /^History/ }).click();
  // Compare: since the version, the sidebar part lost its widget area.
  await versions
    .getByRole("listitem")
    .filter({ hasText: "With the widget area" })
    .getByRole("button", { name: "Compare" })
    .click();
  const since = history.getByRole("region", { name: "Changes since this version" });
  await expect(since).toContainText(/Changed\s+part/);
  await expect(since).not.toContainText("Nothing has changed");
  await versions
    .getByRole("listitem")
    .filter({ hasText: "With the widget area" })
    .getByRole("button", { name: "Restore" })
    .click();
  const sure = page.getByRole("alertdialog").filter({ hasText: "Restore “With the widget area”?" });
  await sure.getByRole("button", { name: "Restore" }).click();
  await expect(file).toHaveCount(0);
  await expect(canvas.locator("aside.sidebar .area")).toHaveCount(1);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await fileButton.click();
  await file.getByRole("menuitem", { name: /^History/ }).click();
  await expect(versions.getByRole("listitem")).toHaveCount(2);
  await expect(versions.getByRole("listitem").first()).toContainText("Before restoring “With the widget area”");
  await versions.getByRole("button", { name: /^Delete Before restoring/ }).click();
  await page.getByRole("alertdialog").filter({ hasText: "Delete the version" }).getByRole("button", { name: "Delete" }).click();
  await expect(versions.getByRole("listitem")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(file).toHaveCount(0);

  // Copy and paste (R23): an element copied on Home goes onto About.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Format" }).click();
  await page.locator('[data-command="copy"]').click();
  const outline = page.getByRole("complementary", { name: "Outline" });
  await outline.getByRole("button", { name: "About", exact: true }).click();
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await expect(page.locator('[data-command="paste"]')).toContainText("Paste heading");
  await page.locator('[data-command="paste"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Fresh bread, every morning" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Fresh bread, every morning" })).toHaveCount(0);

  // The library (R23, atlas screen 43): a section saved on Home is
  // inserted on About from Elements › Library…, then deleted from it.
  await outline.getByRole("button", { name: /^Home/ }).click();
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Format" }).click();
  await page.locator('[data-command="library-save"]').click();
  const sectionName = page.getByRole("dialog", { name: "Name this section" });
  await sectionName.getByRole("textbox").fill("Bread heading");
  await sectionName.getByRole("button", { name: "Save to library" }).click();
  await expect(page.getByText("“Bread heading” is in the library.")).toBeVisible();
  await outline.getByRole("button", { name: "About", exact: true }).click();
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "library", "Site parts");
  const library = page.getByRole("dialog", { name: "Library" });
  const saved = library.getByRole("list", { name: "Saved sections" }).getByRole("listitem");
  await expect(saved).toHaveCount(1);
  await expect(saved.first()).toContainText("Bread heading");
  await saved.first().getByRole("button", { name: "Insert" }).click();
  await expect(library).toHaveCount(0);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Fresh bread, every morning" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Fresh bread, every morning" })).toHaveCount(0);
  await clickRibbonCommand(page, "library", "Site parts");
  await saved.first().getByRole("button", { name: "Delete Bread heading" }).click();
  await page
    .getByRole("alertdialog")
    .filter({ hasText: "Delete “Bread heading”" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(library.getByText("No sections saved yet.")).toBeVisible();
  await library.getByRole("button", { name: "Close" }).click();
  await expect(library).toHaveCount(0);
  await outline.getByRole("button", { name: /^Home/ }).click();

  // S6b (R21, atlas screens 33 and 39): a map and a YouTube video show as
  // consent placeholders; nothing loads from another site on the canvas.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "insert-map", "Objects");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".studiora-consent[aria-label='Our place']")).toBeVisible();
  await clickRibbonCommand(page, "insert-embed", "Objects");
  const videoLink = inspector.getByRole("textbox", { name: "Video link" });
  await expect(canvas.locator('[data-studiora-placeholder="missing-video-link"]')).toBeVisible();
  await videoLink.fill("https://youtu.be/M7lc1UVf-VE");
  await videoLink.press("Enter");
  await inspector.getByLabel("Title (for screen readers)").fill("Our bakery");
  await expect(inspector.getByLabel("Shape")).toBeHidden();
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByRole("tabpanel", { name: "Layout", exact: true }).getByLabel("Shape").selectOption("4:3");
  await expect(videoLink).toBeHidden();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.locator(".studiora-consent.studiora-ratio-4-3[aria-label='Our bakery']")).toBeVisible();
  await expect(canvas.locator("iframe")).toHaveCount(0);
  for (const label of ["Our bakery", "Our place"]) {
    await canvas.locator(`.studiora-consent[aria-label='${label}']`).click();
    await ribbon.getByRole("tab", { name: "Format" }).click();
    await page.locator('[data-command="delete"]').click();
    await expect(page.getByText("All changes saved")).toBeVisible();
  }
  await expect(canvas.locator(".studiora-consent")).toHaveCount(0);

  // S6b (R18, atlas screen 41): rotate the heading, give it an entrance
  // that runs only for visitors who allow motion, and (R21, screen 38) an
  // anchor that a menu item can link to.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Format" }).click();
  await page.locator('[data-command="rotate"]').click();
  await expect(page.locator("#st-rotate")).toBeFocused();
  await page.locator("#st-rotate").fill("5");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("rotate", "5deg");
  await page.locator('[data-command="entrance"]').click();
  await page.locator("#st-animation").selectOption("rise");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveCSS("animation-name", "studiora-enter-rise");
  await page.locator('[data-command="anchor"]').click();
  await expect(page.locator("#f-anchor")).toBeFocused();
  await page.locator("#f-anchor").fill("bread");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toHaveAttribute("id", "bread");
  await ribbon.getByRole("tab", { name: "Menu" }).click();
  await page.locator('[data-command="menu-editor"]').click();
  await expect(tool.locator("option", { hasText: "Section: #bread (Home)" }).first()).toBeAttached();
  await closeTool();
  // Back to how it was, through the same commands.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await ribbon.getByRole("tab", { name: "Format" }).click();
  await page.locator('[data-command="rotate"]').click();
  await page.locator("#st-rotate").fill("");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.locator('[data-command="entrance"]').click();
  await page.locator("#st-animation").selectOption("");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.locator('[data-command="anchor"]').click();
  await page.locator("#f-anchor").fill("");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).not.toHaveAttribute("id", "bread");
  await expect(freshHeading).toHaveCSS("animation-name", "none");

  // S6b (R18, atlas screen 13): default looks for quotes, lines, lists and tables.
  await ribbon.getByRole("tab", { name: "General", exact: true }).click();
  await page.locator('[data-command="content-defaults"]').click();
  await expect(tool.getByRole("tablist", { name: "Element" }).getByRole("tab")).toHaveText([
    "Paragraphs",
    "Quotes",
    "Lines",
    "Lists",
    "Tables",
    "Table header cells",
  ]);
  await closeTool();

  // S7: create both post templates and see changes on sample content
  // without writing any actual posts into the project or the CMS.
  await ribbon.getByRole("tab", { name: "Posts", exact: true }).click();
  await page.locator('[data-command="post-templates"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(page.locator(".post-view-bar")).toContainText("Designing the Posts template");
  const samplePost = canvas.getByRole("heading", { name: "A new season starts here", level: 2 });
  await expect(samplePost.getByRole("link")).toHaveAttribute("href", /_posts\/a-new-season\/$/);
  const firstDate = canvas.locator('time[datetime="2026-03-14"]');
  await expect(firstDate).toHaveCount(0);
  await page.locator('[data-command="post-add-post-date"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(firstDate).toBeVisible();

  await page.locator('[data-command="post-view-single"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(page.locator(".post-view-bar")).toContainText("Designing the Post template");
  await expect(canvas.getByRole("heading", { name: "A new season starts here", level: 1 })).toBeVisible();
  await expect(canvas.getByRole("navigation", { name: "Breadcrumbs" })).toContainText("A new season starts here");
  await page.locator(".post-view-bar").getByRole("button", { name: "Back to Home" }).click();
  await expect(canvas.getByRole("heading", { name: "Fresh bread, every morning" })).toBeVisible();

  await ribbon.getByRole("tab", { name: "Posts", exact: true }).click();
  await page.locator('[data-command="post-defaults"]').click();
  await expect(tool.getByRole("tablist", { name: "Element" }).getByRole("tab")).toHaveText([
    "Post titles",
    "Post titles, on hover",
    "Post date, author and categories",
    "Widgets",
    "Widget titles",
    "Breadcrumbs",
    "Pagination",
  ]);
  await closeTool();

  // M4: keyboard-open the existing settings sections, then save the
  // public deployment address and a custom search title without touching
  // the visible page title in the canvas.
  await ribbon.getByRole("tab", { name: "General" }).click();
  await page.locator('[data-command="site-settings"]').click();
  await tool.getByRole("tab", { name: "Search and sharing", exact: true }).click();
  const publicAddress = tool.getByLabel("Public website address");
  await publicAddress.fill("https://bakery.example.test/shop/");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(publicAddress).toHaveValue("https://bakery.example.test/shop/");
  await tool.getByRole("tab", { name: "Storefront", exact: true }).click();
  await tool.getByLabel("Shop catalog layout").selectOption("page");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(tool.getByLabel("Shop catalog layout")).toHaveValue("page");
  const productFields = tool.getByRole("list", { name: "Single product fields" });
  await tool.getByLabel("Choose a product field").selectOption("price");
  await tool.getByRole("button", { name: "Add product field" }).click();
  await tool.getByLabel("Choose a product field").selectOption("title");
  await tool.getByRole("button", { name: "Add product field" }).click();
  await tool.getByRole("button", { name: "Move Product title up" }).click();
  await expect(productFields.getByRole("listitem").first()).toContainText("Product title");
  await expect(productFields.getByRole("listitem").last()).toContainText("Price");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await tool.getByRole("tab", { name: "Language", exact: true }).click();
  await expect(tool.locator("#site-language")).not.toHaveValue(/https:/);
  await closeTool();
  await ribbon.getByRole("tab", { name: "Pages", exact: true }).click();
  await page.locator('[data-command="page-settings"]').click();
  await tool.getByRole("tab", { name: "Search and sharing" }).click();
  await tool.getByLabel("Search title").fill("Fresh bakery in town");
  await tool.getByLabel("Search description").fill("A small bakery with daily bread.");
  await tool.getByLabel("Hide from search engines").check();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(freshHeading).toBeVisible();
  await closeTool();

  // M6: place and label a contact form without allowing the canvas to send.
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "insert-contact-form", "Objects");
  await expect(inspector.getByRole("heading", { name: "Contact form" })).toBeVisible();
  await inspector.getByLabel("Name field label").fill("Your full name");
  await inspector.getByLabel("Privacy policy page").selectOption("about");
  await expect(page.getByText("All changes saved")).toBeVisible();
  const contact = canvas.locator(".studiora-contact");
  await expect(contact.getByLabel("Your full name")).toBeDisabled();
  await expect(contact.getByRole("button", { name: "Send" })).toBeDisabled();
  await expect(contact.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "about/");

  // Authored languages are independent of the Studio interface.
  await ribbon.getByRole("tab", { name: "General" }).click();
  await page.locator('[data-command="site-settings"]').click();
  await tool.getByRole("tab", { name: "Language", exact: true }).click();
  await expect(tool.getByRole("heading", { name: "Website content languages" })).toBeVisible();
  await tool.getByLabel("Language tag").fill("fr");
  await tool.getByLabel("Visitor-facing language name").fill("Français");
  await tool.getByRole("button", { name: "Add language" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await closeTool();

  await ribbon.getByRole("tab", { name: "Menu" }).click();
  await page.locator('[data-command="menu-language-switcher"]').click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.locator(".editor-outline-pages").getByRole("button", { name: "Add page", exact: true }).click();
  await ask.getByRole("textbox").fill("Prices");
  await ask.getByRole("button", { name: "Add page" }).click();
  await ribbon.getByRole("tab", { name: "Pages", exact: true }).click();
  await page.locator('[data-command="page-settings"]').click();
  await expect(tool.getByLabel("Page language")).toHaveCount(0);
  await tool.getByRole("group", { name: "Français" }).getByLabel("Title").fill("Tarifs");
  await tool.getByLabel("Status").selectOption("publish");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await closeTool();
  await page.getByRole("group", { name: "Page language" }).getByRole("button", { name: /^Français/ }).click();
  await expect(canvas.locator("html")).toHaveAttribute("lang", "fr");
  const alternate = canvas.getByRole("navigation", { name: "Language versions" });
  await expect(alternate.getByRole("link", { name: "Français" })).toHaveAttribute("aria-current", "page");
  await expect(alternate.getByRole("link", { name: "English", exact: true })).toBeVisible();
  await page.getByRole("switch", { name: "Visitors see it" }).check();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.getByRole("group", { name: "Page language" }).getByRole("button", { name: "English" }).click();
  await outline.getByRole("button", { name: /^Home/ }).click();
  await expect(canvas.locator("html")).toHaveAttribute("lang", "en");
  await expect(alternate.getByRole("link", { name: "Français" })).toHaveAttribute("href", "home-fr/");
  await expect(page.getByRole("tab", { name: "General" })).toBeVisible();

  // Device widths resize the canvas.
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile" }).click();
  await expect(page.locator("iframe.canvas")).toHaveCSS("width", "390px");
  await page.locator(".device-tabs").getByRole("button", { name: "Desktop" }).click();

  // --- File › Export…
  await fileButton.click();
  await file.getByRole("menuitem", { name: /^Export…/ }).click();
  const dialog = page.getByRole("dialog", { name: "Export as…" });
  await dialog.getByRole("radio", { name: /^Drupal/ }).check();
  await expect(dialog.getByText("Put the theme's folder in Drupal's themes folder", { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.locator("code", { hasText: "e2e-bakery-drupal-theme-0.1.0.zip" })).toBeVisible();
  await expect(dialog.locator("code", { hasText: /e2e-bakery-drupal-content-\d{8}-\d{6}\.zip/ })).toBeVisible();

  await dialog.getByRole("radio", { name: /^Static HTML/ }).check();
  await expect(dialog.getByText("What this export leaves out")).toBeVisible();
  await expect(dialog.getByText("Static HTML has no post content for post-list.", { exact: false })).toBeVisible();
  await expect(dialog.getByText("Static HTML cannot provide contact form delivery.", { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.locator("code", { hasText: "e2e-bakery-html-site-0.1.0.zip" })).toBeVisible();

  // WooCommerce exports from this WordPress project, but is not a home CMS.
  await dialog.getByRole("radio", { name: /^WooCommerce/ }).check();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.locator("code", { hasText: "e2e-bakery-woocommerce-theme-0.1.0.zip" })).toBeVisible();

  await dialog.getByRole("radio", { name: /^WordPress/ }).check();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.locator("code", { hasText: "e2e-bakery-wordpress-theme-0.1.0.zip" })).toBeVisible();
  await expect(dialog.locator("code", { hasText: "e2e-bakery-wordpress-studiora-contact-0.2.1.zip" })).toBeVisible();
  await expect(dialog.locator("code", { hasText: /e2e-bakery-wordpress-content-\d{8}-\d{6}\.zip/ })).toBeVisible();
  // Saved as a folder (atlas screen 26), never over an existing one.
  await dialog.getByRole("radio", { name: "Folder" }).check();
  await expect(dialog.getByText("the project's exports folder")).toBeVisible();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.locator("code", { hasText: /exports\/e2e-bakery$/ })).toBeVisible();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("already exists");
  await dialog.getByRole("radio", { name: "Zip" }).check();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);

  // --- Back to the project list, in the same window. An edit made just
  // before leaving is saved first.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await inspector.locator("#f-text").fill("Fresh bread, every morning");
  await page.getByRole("button", { name: "← Projects" }).click();
  await expect(page.getByRole("heading", { name: "E2E Bakery" })).toBeVisible();
  await expect(page).not.toHaveURL(/studio=/);

  // The browser's Back and Forward move between the list and Studio too.
  await page.getByRole("button", { name: "Open Studio" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "E2E Bakery" })).toBeVisible();
  await page.goForward();
  await expect(page.getByText("All changes saved")).toBeVisible();

  // A reload stays in Studio, and "← Projects" still returns to the list.
  await page.reload();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.getByRole("button", { name: "← Projects" }).click();
  await expect(page.getByRole("heading", { name: "E2E Bakery" })).toBeVisible();

  // File › New project leaves Studio for the wizard.
  await page.getByRole("button", { name: "Open Studio" }).click();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("dialog", { name: "File" }).getByRole("menuitem", { name: "New project" }).click();
  await expect(page.getByText("What are you building?")).toBeVisible();
  await expect(page).not.toHaveURL(/studio=/);
  expect(page.context().pages()).toHaveLength(1);
});

test("switches the desktop interface to French without translating the site", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await createProject(page, "Boulangerie E2E");
  await expect(page.getByText("All changes saved")).toBeVisible();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  const prefs = page.getByRole("dialog", { name: "Préférences" });
  await expect(prefs.getByLabel("Langue de l’interface")).toHaveValue("fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await prefs.getByRole("button", { name: "Fermer" }).click();
  await expect(page.getByRole("tablist", { name: "Ruban" }).getByRole("tab", { name: "Composants", exact: true })).toBeVisible();

  const frenchComponents = page.getByRole("tablist", { name: "Ruban" }).getByRole("tab", { name: "Composants", exact: true });
  await frenchComponents.click();
  await expect(page.getByRole("button", { name: "Formulaire de contact" })).toBeVisible();

  await page.keyboard.press("Control+k");
  const search = page.getByRole("searchbox", { name: "Rechercher une commande" });
  await search.fill("mega menu");
  await expect(page.getByRole("option", { name: /Méga menu/ }).first()).toBeVisible();
  await search.press("Escape");

  const frame = page.frameLocator("iframe.canvas");
  await expect(frame.locator("html")).toHaveAttribute("lang", "en");
  const heading = frame.getByRole("heading", { name: "What we do" });
  await heading.click();
  const authorText = page.getByRole("textbox", { name: "Texte", exact: true });
  await expect(authorText).toHaveText("What we do");
  await authorText.fill("Bread and pastries");
  await expect(page.getByText("Tout est enregistré")).toBeVisible();
  await expect(frame.getByRole("heading", { name: "Bread and pastries" })).toBeVisible();

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(frame.getByRole("heading", { name: "Bread and pastries" })).toBeVisible();
  await expect(frame.locator("html")).toHaveAttribute("lang", "en");

  const frenchFile = page.getByRole("button", { name: "Fichier", exact: true });
  await frenchFile.click();
  await page.getByRole("menuitem", { name: /^Exporter…/ }).click();
  const exportDialog = page.getByRole("dialog", { name: "Exporter sous…" });
  await exportDialog.getByRole("radio", { name: /^Static HTML/ }).check();
  await exportDialog.getByRole("button", { name: "Exporter", exact: true }).click();
  await expect(exportDialog.locator("code", { hasText: "boulangerie-e2e-html-site-0.1.0.zip" })).toBeVisible();
  await exportDialog.getByRole("button", { name: "Fermer" }).click();

  await frenchFile.click();
  await page.getByRole("menuitem", { name: /^Préférences/ }).click();
  await page.getByLabel("Langue de l’interface").selectOption("en");
  await expect(page.getByRole("dialog", { name: "Preferences" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("the library lists a section that is still being saved when it opens", exerciseLibraryDuringSave);

test("finds accented saved sections and preserves local favourites and successful recent inserts", exerciseSavedLibraryBrowsing);

test("saved and recent sections use the same exact gap without writing on cancel", exerciseSavedLibraryGap);
