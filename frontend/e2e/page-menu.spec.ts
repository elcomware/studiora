import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("connects a published page to a submenu from Page settings", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Page Navigation");
  await page.locator(".editor-outline-pages").getByRole("button", { name: "Add page", exact: true }).click();
  const newPage = page.locator("dialog.app-dialog[open]");
  await newPage.getByRole("textbox").fill("Projects");
  await newPage.getByRole("button", { name: "Add page", exact: true }).click();

  const openSettings = async () => {
    await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Pages", exact: true }).click();
    await page.locator('[data-command="page-settings"]').click();
    return page.getByRole("dialog", { name: "Page settings" });
  };
  let settings = await openSettings();
  await settings.getByRole("tab", { name: "Navigation menus" }).click();
  await expect(settings.getByText("Publish this page before adding it to a menu.")).toBeVisible();
  await expect(settings.getByRole("button", { name: "Add to menu" })).toHaveCount(0);
  await settings.getByRole("tab", { name: "Page", exact: true }).click();
  await settings.getByLabel("Status", { exact: true }).selectOption("publish");
  await settings.getByRole("tab", { name: "Navigation menus" }).click();
  await settings.getByRole("combobox", { name: "Choose menu" }).selectOption("main");
  await settings.getByRole("combobox", { name: "Place under" }).selectOption({ label: "About" });
  await settings.getByRole("button", { name: "Add to menu", exact: true }).click();
  await expect(settings.getByText("About › Projects", { exact: true })).toBeVisible();
  await expect(settings.getByText(/already in this menu/)).toBeVisible();
  await expect(settings.getByRole("button", { name: "Add to menu" })).toHaveCount(0);
  await expect(settings.getByText("All changes saved")).toBeVisible();
  await settings.getByRole("button", { name: "Close", exact: true }).click();

  const canvas = page.frameLocator("iframe.canvas");
  const submenu = canvas.getByRole("banner").locator(".menu-bar > ul > li").filter({ hasText: /^About/ });
  await submenu.hover();
  await expect(submenu.getByRole("link", { name: "Projects", exact: true })).toBeVisible();
  await expect(submenu.getByRole("link", { name: "Projects", exact: true })).toHaveAttribute("href", /projects\/?$/);

  await page.reload();
  await page.locator(".editor-outline-pages").getByRole("button", { name: "Projects", exact: true }).click();
  settings = await openSettings();
  await settings.getByRole("tab", { name: "Navigation menus" }).click();
  await expect(settings.getByText("About › Projects", { exact: true })).toBeVisible();
});

test("property dialogs keep navigation, editing controls and save status separate on a small screen", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Dialog layout");
  const opener = page.locator('[data-command="page-settings"]');
  await page.getByRole("tab", { name: "Pages", exact: true }).click();
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Page settings" });
  const tabs = dialog.getByRole("tablist", { name: "Page settings" });
  await expect(tabs.getByRole("tab", { name: "Page", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(dialog.getByRole("tabpanel", { name: "Page", exact: true }).getByLabel("Title")).toBeVisible();
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 490 }]) {
    await page.setViewportSize(size);
    const baseTab = tabs.getByRole("tab", { name: "Page", exact: true });
    await baseTab.click();
    const frame = await dialog.boundingBox();
    const tabBar = await tabs.boundingBox();
    const footer = await dialog.getByRole("status").boundingBox();
    for (const label of ["Navigation menus", "Search and sharing"]) {
      await tabs.getByRole("tab", { name: label }).click();
      expect(await dialog.boundingBox()).toEqual(frame);
      expect(await tabs.boundingBox()).toEqual(tabBar);
      expect(await dialog.getByRole("status").boundingBox()).toEqual(footer);
    }
  }
  const pageTab = tabs.getByRole("tab", { name: "Page", exact: true });
  await pageTab.focus();
  await page.keyboard.press("End");
  const search = tabs.getByRole("tab", { name: "Search and sharing" });
  await expect(search).toBeFocused();
  await expect(search).toHaveAttribute("aria-selected", "true");
  await expect(dialog.getByLabel("Search title")).toBeVisible();
  await expect(dialog.getByLabel("Title", { exact: true })).toBeHidden();
  const close = dialog.getByRole("button", { name: "Close", exact: true });
  const status = dialog.getByRole("status");
  const initialClose = (await close.boundingBox())!.y;
  const initialStatus = (await status.boundingBox())!.y;
  await dialog.locator(".studio-tool-body").evaluate((body) => { body.scrollTop = body.scrollHeight; });
  expect(await dialog.locator(".studio-tool-body").evaluate((body) => body.scrollTop)).toBeGreaterThan(0);
  expect((await close.boundingBox())!.y).toBe(initialClose);
  expect((await status.boundingBox())!.y).toBe(initialStatus);
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("reviews wrapper removal in the real canvas before a single explicit edit", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Page health review");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, ch) => Math.imul(hash ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design } = await call("LoadWorkspace", project);
  const content = { type: "paragraph", props: { text: "School resources and contact details", anchor: "proof-copy" } };
  const wrapper = { type: "group", children: [content] };
  design.pages[0].nodes = [wrapper];
  expect((await call("SaveDesign", project, design)).saved).toBe(true);
  await page.reload();
  await page.getByRole("tab", { name: "Pages", exact: true }).click();
  await page.locator('[data-command="page-settings"]').click();
  const settings = page.getByRole("dialog", { name: "Page settings" });
  const trigger = settings.getByRole("button", { name: "Review wrapper removal" });
  await trigger.press("Enter");
  await expect(settings.getByLabel("Preview width")).toBeFocused();
  await settings.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(trigger).toBeFocused();
  expect((await call("LoadWorkspace", project)).design.pages[0].nodes).toMatchObject([wrapper]);
  await trigger.press("Enter");
  const health = settings.getByRole("region", { name: "Page health" });
  await expect(health.getByText(/line breaks/i)).toBeVisible();
  const apply = health.getByRole("button", { name: "Remove wrapper" });
  await expect(apply).toBeDisabled();
  await expect(health.frameLocator("iframe").locator(".group > #proof-copy")).toBeVisible();
  await health.getByRole("button", { name: "After", exact: true }).click();
  await expect(health.frameLocator("iframe").locator("#proof-copy")).toBeVisible();
  await expect(health.frameLocator("iframe").locator(".group > #proof-copy")).toHaveCount(0);
  expect((await call("LoadWorkspace", project)).design.pages[0].nodes).toMatchObject([wrapper]);
  await health.getByLabel("Preview width").selectOption("768");
  await expect(health.frameLocator("iframe").locator("#proof-copy")).toBeVisible();
  await expect(apply).toBeDisabled();
  await health.getByRole("button", { name: "Before", exact: true }).click();
  await expect(health.frameLocator("iframe").locator(".group > #proof-copy")).toBeVisible();
  await expect(apply).toBeEnabled();
  await apply.click();
  await expect.poll(async () => (await call("LoadWorkspace", project)).design.pages[0].nodes).toMatchObject([content]);
  await settings.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect.poll(async () => (await call("LoadWorkspace", project)).design.pages[0].nodes).toMatchObject([wrapper]);
});

test("chooses which section marks a page that sits in several", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Marked Section");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: [project, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const doc = (await call("LoadWorkspace")).design;
  const home = doc.pages.find((p: { home?: boolean }) => p.home).id;
  const inside = [{ label: "Home", page: home }];
  doc.schema = 28;
  doc.menus[0].items = [{ label: "About", page: "about", items: inside }, { label: "Contact", page: "contact", items: inside }];
  const menu = doc.parts.find((p: { area: string }) => p.area === "header").nodes.flatMap(function all(n: { children?: unknown[] }): unknown[] {
    return [n, ...(n.children ?? []).flatMap(all as never)];
  }).find((n: { type: string }) => n.type === "menu");
  menu.props.activeStyle = "line";
  expect((await call("SaveDesign", doc)).saved).toBe(true);
  await page.reload();
  const current = page.frameLocator("iframe.canvas").getByRole("banner").locator(".menu-bar > ul > li:has([aria-current])");
  await expect(current).toHaveText(/^About/);
  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Pages", exact: true }).click();
  await page.locator('[data-command="page-settings"]').click();
  const settings = page.getByRole("dialog", { name: "Page settings" });
  await settings.getByRole("tab", { name: "Navigation menus" }).click();
  await settings.getByLabel("Belongs to").selectOption({ label: "Contact" });
  await expect(current).toHaveText(/^Contact/);
});
