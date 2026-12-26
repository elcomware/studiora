import { clickRibbonCommand } from "./fixtures/ribbon";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("builds nested header and footer layouts and a video hero without a slideshow", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Flexible regions");

  const frame = page.locator("iframe.canvas");
  const canvas = frame.contentFrame();
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await expect(canvas.getByRole("banner")).toHaveCount(1);
  await frame.evaluate((iframe: HTMLIFrameElement) => Object.assign(iframe, { beforeLayout: iframe.contentDocument }));

  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "header-add-container", "Site parts");
  const picker = page.getByRole("dialog", { name: "Add container" });
  await picker.getByText("Custom columns", { exact: true }).click();
  await picker.getByLabel("Column sizing").selectOption("weighted");
  await picker.getByLabel("Column weights").fill("1:4");
  await picker.getByRole("button", { name: "Add these columns" }).click();
  const newRow = canvas.locator('.columns[data-studiora-selected][data-studiora^="part:header/"]');
  await expect(newRow.locator(":scope > .column")).toHaveCount(2);
  const rowPath = await newRow.getAttribute("data-studiora");
  const row = canvas.locator(`[data-studiora="${rowPath}"]`);
  const cells = row.locator(":scope > .column");
  await expect(cells.nth(0)).toHaveAttribute("style", /--basis:20%/);
  await expect(cells.nth(1)).toHaveAttribute("style", /--basis:80%/);
  await expect(cells.nth(0)).not.toContainText("Cell");
  await expect(cells.nth(0)).toBeVisible();
  await cells.nth(0).click();
  await clickRibbonCommand(page, "header-add-container", "Site parts");
  await picker.getByRole("button", { name: "Add stacked group" }).click();
  const identity = cells.nth(0).locator(".group.is-stack");
  await expect(identity).toHaveAttribute("data-studiora-selected", "");
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-icon"]').click();
  await page.locator('[data-command="insert-heading"]').click();
  await page.locator('[data-command="insert-paragraph"]').click();
  await expect(identity.locator(":scope > .icon")).toHaveCount(1);
  await expect(identity.getByRole("heading", { name: "Heading", exact: true })).toBeVisible();
  await expect(identity.locator(":scope > p")).toHaveCount(1);
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await cells.nth(1).click();
  await clickRibbonCommand(page, "header-add-container", "Site parts");
  await picker.locator('[data-container-choice="4"]').click();
  await expect(cells.nth(1).locator(":scope > .columns > .column")).toHaveCount(4);
  await expect(canvas.getByRole("banner")).toHaveCount(1);
  await expect(canvas.getByRole("banner").getByRole("link", { name: "About" })).toBeVisible();

  await ribbon.getByRole("tab", { name: "Menu", exact: true }).click();
  await page.locator('[data-command="menu-editor"]').click();
  const navigation = page.getByRole("dialog", { name: "Menu items" });
  await navigation.getByRole("button", { name: "Add submenu link: Home" }).click();
  await expect(navigation.getByRole("list", { name: "Submenu of Home" })).toBeVisible();
  await navigation.getByRole("button", { name: "Close", exact: true }).click();
  const submenu = canvas.getByRole("banner").locator(".menu-bar > ul > li").filter({ hasText: /^Home/ });
  await expect(submenu).toContainText("New link");
  await submenu.hover();
  await expect(submenu.getByRole("link", { name: "New link", exact: true })).toBeVisible();

  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "footer-add-container", "Site parts");
  await picker.locator('[data-container-choice="group-row"]').click();
  await expect(canvas.locator('.group.is-row[data-studiora-selected][data-studiora^="part:footer/"]')).toHaveCount(1);

  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "add-hero", "Ready-made sections");
  const hero = canvas.locator('section[data-studiora="page:home/0"]');
  await expect(hero).toHaveAttribute("data-studiora-selected", "");
  const inspector = page.locator("aside.inspector");
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  await inspector.getByText("Gradient and texture", { exact: true }).click();
  await inspector.getByRole("radio", { name: "Video", exact: true }).check();
  // Keep a real media upload pending while another property saves, then
  // release its result. The late upload must keep both edits and the revision.
  let revealUpload!: () => void, assetStored!: () => void;
  const pending = new Promise<void>((resolve) => { revealUpload = resolve; });
  const stored = new Promise<void>((resolve) => { assetStored = resolve; });
  await page.route("**/call/119752117", async (route) => {
    const uploaded = await route.fetch();
    assetStored();
    await pending;
    await route.fulfill({ response: uploaded });
  }, { times: 1 });
  await inspector.getByLabel("Video files").setInputFiles({
    name: "Hero Clip.webm", mimeType: "video/webm",
    buffer: readFileSync(new URL("./fixtures/clip.webm", import.meta.url)),
  });
  try {
    await stored;
    const save = page.waitForResponse((response) => response.url().endsWith("/call/2022586983"));
    await inspector.getByLabel("Overlay opacity (%)", { exact: true }).fill("35");
    expect(await (await save).json()).toMatchObject({ saved: true });
    await expect(page.getByText("All changes saved")).toBeVisible();
  } finally {
    revealUpload();
  }
  const video = hero.locator("video.studiora-background-video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(1);
  await expect(inspector.getByLabel("Overlay opacity (%)", { exact: true })).toHaveValue("35");
  const pick = async (key: string, slug: string) => {
    const field = inspector.locator(`#st-${key}`);
    await field.click();
    await inspector.getByRole("group", { name: "Site colours", exact: true }).locator(`[data-colour="${slug}"]`).click();
    await expect(field).toHaveAttribute("value", slug);
    await field.click();
  };
  await pick("backgroundOverlay", "contrast");
  const background = () => hero.evaluate((node) => getComputedStyle(node, "::before").backgroundImage);
  await expect.poll(background).toMatch(/linear-gradient.*(?:0\.35|35%)/);
  const solid = await background();
  await inspector.getByRole("button", { name: "Add a gradient", exact: true }).click();
  await inspector.getByRole("slider", { name: "First colour", exact: true }).focus();
  await pick("gradientFrom", "contrast");
  await inspector.getByRole("slider", { name: "Last colour", exact: true }).focus();
  await pick("gradientTo", "accent");
  await expect.poll(background).not.toBe(solid);
  await expect.poll(background).toMatch(/linear-gradient.*(?:0\.35|35%)/);
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-heading"]').click();
  const heading = hero.getByRole("heading", { name: "Heading", exact: true });
  await expect(heading).toBeVisible();
  await expect(heading).toHaveCSS("opacity", "1");
  await expect(hero.locator("video")).toHaveCount(1);
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await frame.evaluate((el: HTMLIFrameElement & { beforeLayout?: Document }) => el.beforeLayout === el.contentDocument)).toBe(true);
});

test("fades a continuous pattern behind two sections without fading content", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Shared pattern density", "blank");
  const dir = new URL(page.url()).searchParams.get("studio");
  const read = async () => (await (await page.request.post("/call/1548551897", { data: [dir] })).json()).design;
  const authored = await read();
  const home = authored.pages.find((p: { home?: boolean }) => p.home);
  home.nodes = [{ type: "group", props: { anchor: "shared-pattern", layout: "stack", padding: "24px", texture: "grid" }, children: [
    { type: "group", props: { tag: "section", anchor: "pattern-one" }, children: [
      { type: "heading", props: { level: "2", text: "First section is clear" } },
    ] },
    { type: "group", props: { tag: "section", anchor: "pattern-two" }, children: [
      { type: "button", props: { text: "Second section is clear", url: "https://example.org/" } },
    ] },
  ] }];
  expect((await (await page.request.post("/call/2022586983", { data: [dir, authored] })).json()).saved).toBe(true);
  await page.reload();
  const canvas = page.frameLocator("iframe.canvas");
  const shared = canvas.locator("#shared-pattern");
  // Padding deliberately leaves a click point outside both child sections.
  await shared.click({ position: { x: 8, y: 8 } });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  const opacity = inspector.getByLabel("Pattern opacity (%)", { exact: true });
  const group = inspector.locator("details.property-section").filter({ hasText: "Gradient and texture" });
  if (!(await group.evaluate((node: HTMLDetailsElement) => node.open))) await group.locator("summary").click();
  await opacity.fill("37");
  await expect(shared).toHaveCSS("background-image", /opacity='\.37'/);
  await expect(shared).toHaveCSS("opacity", "1");
  await expect(shared.locator(":scope > #pattern-one")).toHaveCSS("background-image", "none");
  await expect(shared.locator(":scope > #pattern-two")).toHaveCSS("background-image", "none");
  await expect(shared.getByRole("heading", { name: "First section is clear" })).toBeVisible();
  await expect(shared.getByRole("link", { name: "Second section is clear" })).toHaveAttribute("href", "https://example.org/");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  const saved = await read();
  expect(saved.schema).toBe(23);
  expect(saved.pages.find((p: { home?: boolean }) => p.home).nodes[0].props.textureOpacity).toBe("37");
  await page.reload();
  await expect(shared).toHaveCSS("background-image", /opacity='\.37'/);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exportDialog = page.getByRole("dialog", { name: "Export as…" });
  await exportDialog.getByRole("radio", { name: /^Static HTML/ }).check();
  await exportDialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exportDialog.locator("code", { hasText: "shared-pattern-density-html-site-0.1.0.zip" })).toBeVisible();
  const guest = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 850 } });
  try {
    const visitor = await guest.newPage();
    await visitor.goto("/__e2e__/shared-pattern-density/");
    const pattern = visitor.locator("#shared-pattern");
    await expect(pattern).toHaveCSS("background-image", /opacity='\.37'/);
    await expect(pattern).toHaveCSS("opacity", "1");
    await expect(pattern.locator(":scope > section")).toHaveCount(2);
    await expect(pattern.getByRole("heading", { name: "First section is clear" })).toBeVisible();
    await expect(pattern.getByRole("link", { name: "Second section is clear" })).toHaveAttribute("href", "https://example.org/");
  } finally { await guest.close(); }
});
