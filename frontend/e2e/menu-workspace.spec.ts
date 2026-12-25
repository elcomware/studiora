import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

test("finds and manages a third-level link without opening every form", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Large navigation");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  design.menus![0].items = Array.from({ length: 5 }, (_, i) => ({
    label: `Section ${i + 1}`, page: "home",
    items: Array.from({ length: 5 }, (_, j) => ({
      label: `Group ${i + 1}.${j + 1}`, page: "about",
      items: Array.from({ length: 5 }, (_, k) => ({
        label: `Link ${i + 1}.${j + 1}.${k + 1}`, url: `https://example.com/${i}/${j}/${k}`,
      })),
    })),
  }));
  expect((await call("SaveDesign", project, design)).saved).toBe(true);

  const dialog = page.getByRole("dialog", { name: "Menu items" });
  const openMenu = async () => {
    await page.getByRole("tab", { name: "Menu", exact: true }).click();
    await page.locator('[data-command="menu-editor"]').click();
    await expect(dialog).toBeVisible();
  };
  await page.reload();
  await openMenu();
  const hierarchy = dialog.getByRole("list", { name: "Menu items", exact: true });
  await expect(hierarchy.locator("[data-menu-row]")).toHaveCount(5);
  await expect(dialog.getByRole("textbox", { name: /^Label of / })).toHaveCount(1);
  const expand = hierarchy.getByRole("button", { name: "Expand Section 1" });
  await expand.focus();
  await page.keyboard.press("Space");
  await expect(hierarchy.locator("[data-menu-row]")).toHaveCount(10);
  await expect(dialog.getByRole("textbox", { name: /^Label of / })).toHaveCount(1);
  await hierarchy.getByRole("button", { name: "Section 1", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(hierarchy.getByRole("button", { name: "Group 1.1", exact: true })).toBeFocused();
  await hierarchy.getByRole("button", { name: "Collapse Section 1" }).click();
  await expect(hierarchy.locator("[data-menu-row]")).toHaveCount(5);
  const search = dialog.getByRole("searchbox", { name: "Find a link" });
  await search.fill("Link 3.4.2");
  const link = hierarchy.getByRole("button", { name: "Link 3.4.2", exact: true });
  await expect(link).toBeVisible();
  await expect(hierarchy.getByRole("button", { name: "Section 3", exact: true })).toBeVisible();
  await expect(hierarchy.getByRole("button", { name: "Group 3.4", exact: true })).toBeVisible();
  await expect(hierarchy.getByRole("button", { name: "Section 2", exact: true })).toHaveCount(0);
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("textbox", { name: "Address of Link 3.4.2" })).toHaveValue("https://example.com/2/3/1");
  await expect(dialog.getByRole("navigation", { name: "Current placement" })).toContainText("Section 3");
  await dialog.getByRole("combobox", { name: "Place under" }).selectOption({ label: "Section 2 › Group 2.1" });
  await expect(dialog.getByRole("navigation", { name: "Current placement" })).toContainText("Group 2.1");
  await dialog.getByRole("button", { name: "Move up: Link 3.4.2" }).click();
  await expect(dialog.getByRole("textbox", { name: "Address of Link 3.4.2" })).toHaveValue("https://example.com/2/3/1");
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.reload();
  await openMenu();
  await search.fill("Link 3.4.2");
  await hierarchy.getByRole("button", { name: "Link 3.4.2", exact: true }).click();
  await expect(dialog.getByRole("navigation", { name: "Current placement" })).toContainText("Group 2.1");
  const { design: stored }: { design: Doc } = await call("LoadWorkspace", project);
  expect(stored.menus![0].items![1].items![0].items![4].label).toBe("Link 3.4.2");
  expect(stored.menus![0].items![2].items![3].items!.map(({ label }) => label)).not.toContain("Link 3.4.2");
  await page.setViewportSize({ width: 390, height: 490 });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await dialog.getByRole("textbox", { name: "Label of Link 3.4.2" }).fill("A renamed mobile link");
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "Label of A renamed mobile link" })).toBeInViewport();
});

test("adds decorative art to one menu branch, restores it and exports HTML", async ({ page, context, browser }) => {
  page.setDefaultTimeout(10_000);
  await page.goto("/");
  await createProject(page, "Menu artwork proof");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  const nav = design.parts!.find((part) => part.id === "header")!.nodes![0].children!.find((node) => node.type === "menu")!;
  nav.props = { ...nav.props, overlay: "mobile", submenu: "mega" };
  design.menus![0].items = [
    { label: "Services", page: "home", items: [{ label: "Design", page: "about" }] },
    { label: "Contact", page: "contact" },
  ];
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=";
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><path d="M0 0L4 4"/></svg>').toString("base64");
  await call("AddAsset", project, "panel-art.png", png);
  await call("AddAsset", project, "icon-test.svg", svg);
  expect((await call("SaveDesign", project, design)).saved).toBe(true);
  await page.reload();

  const dialog = page.getByRole("dialog", { name: "Menu items" });
  const openMenu = async () => {
    await page.getByRole("tab", { name: "Menu", exact: true }).click();
    await page.locator('[data-command="menu-editor"]').click();
    await expect(dialog).toBeVisible();
  };
  const openArtwork = () => dialog.getByText("Link artwork", { exact: true }).click();
  const closeMenu = () => dialog.getByRole("button", { name: "Close", exact: true }).click();
  await openMenu();
  await openArtwork();
  await dialog.getByText("Choose icon", { exact: true }).click();
  await dialog.getByRole("button", { name: "Browse icon library" }).click();
  const icons = page.getByRole("dialog", { name: "Icon library" });
  await icons.getByRole("searchbox", { name: "Search icons" }).fill("star");
  await icons.getByText("Star", { exact: true }).click();
  await expect(icons).toBeHidden();
  const images = dialog.getByRole("combobox", { name: "Mega panel image" });
  await expect(images.getByRole("option", { name: "icon-test.svg" })).toHaveCount(0);
  await images.selectOption("panel-art.png");
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  await dialog.getByRole("button", { name: "Contact", exact: true }).click();
  await openArtwork();
  await expect(dialog.getByRole("button", { name: "Remove link icon" })).toHaveCount(0);
  await expect(images).toHaveCount(0);
  await closeMenu();

  const canvas = page.frameLocator("iframe.canvas");
  const services = canvas.getByRole("link", { name: "Services", exact: true });
  await expect(services.locator(".menu-item-icon svg")).toHaveAttribute("aria-hidden", "true");
  // Trigger CSS through focus without navigating to the selected link.
  await services.focus();
  const artwork = canvas.locator(".menu-bar .studiora-mega-art img");
  await expect(artwork).toBeVisible();
  await expect(artwork).toHaveAttribute("alt", "");
  await expect.poll(() => artwork.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);

  await page.reload();
  await openMenu();
  await openArtwork();
  await expect(images).toHaveValue("panel-art.png");
  await expect(dialog.getByRole("button", { name: "Remove link icon" })).toBeVisible();
  await closeMenu();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exportDialog = page.getByRole("dialog", { name: "Export as…" });
  await exportDialog.getByRole("radio", { name: /^Static HTML/ }).check();
  await exportDialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exportDialog.locator("code", { hasText: "menu-artwork-proof-html-site-0.1.0.zip" })).toBeVisible();
  // Actual exported visitor page, not an editor/dialog size test.
  const visitorURL = new URL("/__e2e__/menu-art/", page.url()).toString();
  const visitor = await context.newPage();
  await visitor.goto(visitorURL);
  const main = visitor.getByRole("navigation", { name: "Main", exact: true });
  const opener = main.locator('.menu-bar summary[aria-label="Services submenu"]');
  const child = main.getByRole("link", { name: "Design", exact: true });
  await main.getByRole("link", { name: "Services", exact: true }).focus();
  await visitor.keyboard.press("Tab");
  await expect(opener).toBeFocused();
  await visitor.keyboard.press("Enter");
  await expect(child).toBeVisible();
  await visitor.keyboard.press("Tab");
  await expect(child).toBeFocused();
  await visitor.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await expect(child).toBeHidden();
  await visitor.close();

  const phone = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  try {
    const mobile = await phone.newPage();
    // Open the exported About route first so the parent link's Home
    // destination can be distinguished from merely opening the disclosure.
    await mobile.goto(visitorURL + "about/");
    const nav = mobile.getByRole("navigation", { name: "Main", exact: true });
    await nav.locator('summary[aria-label="Menu"]').tap();
    await nav.locator('.menu-overlay summary[aria-label="Services submenu"]').tap();
    await expect(mobile).toHaveURL(visitorURL + "about/");
    await expect(nav.getByRole("link", { name: "Design", exact: true })).toBeVisible();
    await expect.poll(() => mobile.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await nav.getByRole("link", { name: "Services", exact: true }).tap();
    await expect(mobile).toHaveURL(visitorURL);
  } finally { await phone.close(); }

  await exportDialog.getByRole("button", { name: "Close", exact: true }).click();

  await openMenu();
  await page.setViewportSize({ width: 390, height: 490 });
  await openArtwork();
  expect(await dialog.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  await images.selectOption("");
  await dialog.getByRole("button", { name: "Remove link icon" }).click();
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  const { design: saved }: { design: Doc } = await call("LoadWorkspace", project);
  expect(saved.menus![0].items![0]).not.toHaveProperty("icon");
  expect(saved.menus![0].items![0]).not.toHaveProperty("panelImage");
});

test("keeps a blocked floating rail reason visible and offers advice on demand", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Floating rail help");
  await page.getByRole("tab", { name: "Menu", exact: true }).click();
  await page.locator('[data-command="menu-editor"]').click();
  const dialog = page.getByRole("dialog", { name: "Menu items" });
  const addRail = dialog.getByRole("button", { name: "Add floating links rail", exact: true });
  await expect(addRail).toBeEnabled();
  await page.setViewportSize({ width: 390, height: 620 });
  const help = dialog.getByRole("button", { name: "About floating links rails", exact: true });
  const note = dialog.getByText("The rail appears on desktop pages that use this footer.", { exact: true });
  await expect(note).toHaveCount(1, { timeout: 5000 });
  await expect(note).toBeHidden();
  await help.press("Enter");
  await expect(note).toBeVisible();
  await help.press("Escape");
  await expect(help).toBeFocused();
  await expect(note).toBeHidden();
  await dialog.getByRole("button", { name: "+ New", exact: true }).click();
  const prompt = page.locator(".app-dialog");
  await prompt.getByRole("textbox").fill("Empty rail menu");
  await prompt.getByRole("button", { name: "Add menu", exact: true }).click();
  await expect(addRail).toBeDisabled();
  await expect(addRail).toHaveAccessibleDescription("Use 1–6 links to published pages or URLs, without submenus.");
  await expect(dialog.getByText("Use 1–6 links to published pages or URLs, without submenus.", { exact: true })).toBeVisible();
  await expect(dialog).toBeVisible();
});

test("places a real selected menu as an editable desktop floating rail", async ({ page, browser, baseURL }) => {
  await page.goto("/");
  await createProject(page, "Floating links proof");
  const dialog = page.getByRole("dialog", { name: "Menu items" });
  const openMenu = async () => {
    await page.getByRole("tab", { name: "Menu", exact: true }).click();
    await page.locator('[data-command="menu-editor"]').click();
  };
  await openMenu();
  await dialog.getByRole("button", { name: "Add floating links rail", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await openMenu();
  await expect(dialog.getByRole("button", { name: "Select floating links rail", exact: true })).toBeEnabled();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("dialog", { name: "File" }).locator(".file-backstage-sidebar").getByRole("menuitem", { name: /^Export…/ }).click();
  const exports = page.getByRole("dialog", { name: "Export as…" });
  await exports.getByRole("radio", { name: /^Static HTML/ }).check();
  await exports.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exports.locator("code", { hasText: "floating-links-proof-html-site-0.1.0.zip" })).toBeVisible();

  const ctx = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 1440, height: 800 } });
  try {
    const guest = await ctx.newPage();
    await guest.goto("/__e2e__/floating-rail/");
    const rail = guest.locator(".studiora-footer-region aside");
    await expect(rail).toHaveCount(1);
    await expect(rail).toBeVisible();
    await expect(rail).toHaveCSS("position", "fixed");
    await expect(rail).toHaveCSS("bottom", "68px");
    const link = rail.getByRole("link", { name: "About", exact: true });
    await expect(link).toHaveAttribute("href", "about/");
    await link.click();
    await expect(guest).toHaveURL(/floating-rail\/about\/$/);
    await expect(guest.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(rail).toBeVisible();
    await guest.setViewportSize({ width: 390, height: 650 });
    await expect(rail).toBeHidden();
    expect(await guest.locator("html").evaluate(el => el.scrollWidth)).toBe(390);
  } finally {
    await ctx.close();
  }
});
