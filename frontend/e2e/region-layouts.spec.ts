import { clickRibbonCommand } from "./fixtures/ribbon";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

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
  await navigation.getByRole("button", { name: "Add a link under Home" }).click();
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
  await inspector.getByLabel("Overlay colour", { exact: true }).selectOption("contrast", { timeout: 5_000 });
  const background = () => hero.evaluate((node) => getComputedStyle(node, "::before").backgroundImage);
  await expect.poll(background).toMatch(/linear-gradient.*(?:0\.35|35%)/);
  const solid = await background();
  await inspector.getByLabel("Gradient from", { exact: true }).selectOption("contrast", { timeout: 5_000 });
  await inspector.getByLabel("Gradient to", { exact: true }).selectOption("accent", { timeout: 5_000 });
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
