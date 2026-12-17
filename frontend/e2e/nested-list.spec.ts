import { expect, test } from "@playwright/test";
import type { Doc } from "../src/studio/doc";
import { createProject } from "./fixtures/create-project";

test("indents an authored list item into the previous item and outdents it without losing the text", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/");
  await createProject(page, "Nested list proof");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-list"]').click();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const fresh = canvas.locator("ul.list").filter({ hasText: "Second point" });
  await expect(fresh.locator(":scope > li")).toHaveCount(2);
  const path = await fresh.getAttribute("data-studiora");
  const list = canvas.locator(`ul.list[data-studiora="${path}"]`);
  await list.getByText("Second point", { exact: true }).click();
  await page.getByRole("tab", { name: "Format", exact: true }).click();
  const indent = page.locator('[data-command="list-item-indent"]');
  await expect(indent).toBeVisible();
  await indent.click();
  await expect(list.locator(":scope > li")).toHaveCount(1);
  const nested = list.locator(":scope > li > ul > li");
  await expect(nested).toHaveText("Second point");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(nested).toHaveText("Second point");
  await nested.click();
  await page.getByRole("tab", { name: "Format", exact: true }).click();
  await page.locator('[data-command="list-item-outdent"]').click();
  await expect(list.locator(":scope > li")).toHaveText(["First point", "Second point"]);
});

test("Tab moves only a writing list item; editing a parent retains its native child", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/");
  await createProject(page, "Keyboard list proof");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-list"]').click();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const first = canvas.getByText("First point", { exact: true });
  const second = canvas.getByText("Second point", { exact: true });
  await second.dblclick();
  const writer = canvas.locator("[data-canvas-writing]");
  await expect(writer).toHaveText("Second point");
  await writer.press("End");
  await writer.press("Space");
  await writer.press("X");
  await writer.press("Tab");
  const nested = canvas.locator("ul.list > li > ul.list > li");
  await expect(nested).toHaveText("Second point X");
  await expect(writer).toHaveText("Second point X");
  await writer.press("Escape");
  await first.dblclick();
  await expect(writer).toHaveText("First point");
  await writer.press("End");
  await writer.press("Space");
  await writer.press("Y");
  await page.getByRole("tab", { name: "General", exact: true }).click();
  await expect(canvas.getByText("First point Y", { exact: true })).toBeVisible();
  await expect(nested).toHaveText("Second point X");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(nested).toHaveText("Second point X");
  await nested.dblclick();
  await writer.press("Shift+Tab");
  await expect(nested).toHaveCount(0);
  await expect(writer).toHaveText("Second point X");
});

test("ordered and reversed numbering remain native while custom UL indicators stay separate", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/");
  await createProject(page, "Numbered list proof");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-list"]').click();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  await inspector.getByRole("combobox", { name: "Marker style" }).selectOption("chevron");
  await expect(canvas.locator("ul.studiora-marker-chevron > li").first()).toHaveCSS("list-style-type", '"›  "');
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await inspector.getByLabel("Numbered", { exact: true }).selectOption("true");
  await inspector.getByLabel("Start at", { exact: true }).fill("4");
  await inspector.getByLabel("Number style", { exact: true }).selectOption("upper-roman");
  await inspector.getByLabel("Reverse numbering", { exact: true }).selectOption("true");
  const list = canvas.locator("ol.list");
  await expect(list).toHaveAttribute("start", "4");
  await expect(list).toHaveAttribute("reversed", "");
  await expect(list).toHaveCSS("list-style-type", "upper-roman");
  await expect(list).not.toHaveClass(/studiora-marker-chevron/);
});

test("French nesting controls stay reachable by keyboard at three ribbon widths", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/");
  await createProject(page, "Liste imbriquée");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-list"]').click();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const nested = canvas.locator("ul.list > li > ul.list > li");
  const format = page.getByRole("tab", { name: "Mise en forme", exact: true });
  const command = async (id: string, label: string) => {
    const item = page.locator(`[data-command="${id}"]`);
    if (!await item.isVisible()) {
      const group = page.getByRole("button", { name: "Niveaux de liste", exact: true });
      if (!await group.isVisible()) await page.getByRole("button", { name: "Autres groupes", exact: true }).press("Enter");
      await group.press("Enter");
    }
    await expect(item).toHaveAccessibleName(label);
    await item.press("Enter");
  };
  for (const width of [1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await canvas.getByText("Second point", { exact: true }).click();
    await format.press("Enter");
    await command("list-item-indent", "Augmenter le retrait");
    await expect(nested).toHaveText("Second point");
    await command("list-item-outdent", "Réduire le retrait");
    await expect(nested).toHaveCount(0);
  }
});

test("published RTL list has real nested list markup, a logical marker and no editor wrappers", async ({ page, browser, baseURL }) => {
  await page.goto("/");
  await createProject(page, "RTL native list");
  const id = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const key = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${key}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", id);
  design.site = { ...design.site, language: "ar", direction: "rtl" };
  design.pages.find(p => p.id === "home")!.nodes = [{ type: "list", props: { marker: "chevron", anchor: "rtl-list" }, children: [
    { type: "list-item", props: { text: "الأول" }, children: [{ type: "list", props: { ordered: "true", start: "4", numberStyle: "upper-roman", reversed: "true" },
      children: [{ type: "list-item", props: { text: "الفرع", rich: '<a href="#rtl-list">الفرع</a>' } }] }] },
    { type: "list-item", props: { text: "الثاني" } },
  ] }];
  const saved = await call("SaveDesign", id, design);
  expect(saved.issues).toEqual([]);
  expect(saved.saved).toBe(true);
  const exported = await call("ExportAs", id, "html");
  expect(exported.artifacts).toHaveLength(1);
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const visitor = await context.newPage();
    await visitor.goto("/__e2e__/rtl-list/");
    const outer = visitor.locator("ul#rtl-list");
    const child = outer.locator(":scope > li:first-child > ol");
    await expect(visitor.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(outer.locator(":scope > li").first()).toHaveCSS("list-style-type", '"‹  "');
    await expect(child).toHaveAttribute("reversed", "");
    await expect(child).toHaveAttribute("start", "4");
    await expect(child).toHaveCSS("list-style-type", "upper-roman");
    await expect(child.getByRole("link")).toHaveAttribute("href", "#rtl-list");
    await expect(outer.locator("[data-studiora-list-copy], [contenteditable]")).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("converts a range of native list items without changing their content, layout scope or numbering", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/");
  await createProject(page, "Selected list conversion proof");
  const id = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const key = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${key}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", id);
  design.site = { ...design.site, language: "ar", direction: "rtl" };
  const home = design.pages!.find(p => p.id === "home")!;
  home.nodes = [
    { type: "list", props: { ordered: "true", reversed: "true", start: "9", anchor: "native-convert" }, children: [
      { type: "list-item", props: { text: "First entry" } },
      { type: "list-item", props: { text: "Second entry", rich: '<strong>Second</strong> entry' } },
      { type: "list-item", props: { text: "Third entry" }, children: [
        { type: "list", props: { ordered: "true", start: "5" }, children: [
          { type: "list-item", props: { text: "Nested link", rich: '<a href="#native-convert">Nested link</a>' } },
        ] },
      ] },
      { type: "list-item", props: { text: "Fourth entry" } },
      { type: "list-item", props: { text: "Fifth entry" } },
    ] },
    { type: "paragraph", props: { text: "Neighbor stays in place" } },
  ];
  const saved = await call("SaveDesign", id, design);
  expect(saved.issues).toEqual([]);
  expect(saved.saved).toBe(true);
  await page.reload();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const original = canvas.locator("ol#native-convert");
  await expect(original.locator(":scope > li")).toHaveCount(5);
  await expect(canvas.locator("html")).toHaveAttribute("dir", "rtl");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const launch = inspector.getByRole("button", { name: "Change list type…", exact: true });
  const dialog = page.getByRole("dialog", { name: "Change list type", exact: true });
  const outline = page.getByRole("complementary", { name: "Outline" });
  const selectSecond = async (path: string) => {
    const disclosure = outline.locator(".outline-node-line").filter({
      has: page.locator(`[data-outline-path="${path}"]`),
    }).locator("button[aria-expanded]");
    if (await disclosure.getAttribute("aria-expanded") === "false") await disclosure.press("Enter");
    await outline.getByRole("button", { name: "List item: Second entry", exact: true }).press("Enter");
  };
  await selectSecond("page:home/0");
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await launch.press("Enter");
  await expect(dialog.getByLabel("First item", { exact: true })).toHaveValue("2");
  await dialog.getByLabel("Last item", { exact: true }).fill("1");
  await expect(dialog.getByRole("button", { name: "Change to bullets", exact: true })).toBeDisabled();
  await dialog.getByLabel("Last item", { exact: true }).fill("3");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(original.locator(":scope > li")).toHaveCount(5);
  await launch.click();
  await dialog.getByLabel("Last item", { exact: true }).fill("3");
  await expect(dialog.getByRole("status")).toHaveText("This creates 3 lists in the same reading order.");
  await dialog.getByRole("button", { name: "Change to bullets", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const middle = canvas.locator("ol#native-convert + ul.list");
  const last = canvas.locator("ol#native-convert + ul.list + ol.list");
  await expect(original.locator(":scope > li")).toHaveText(["First entry"]);
  await expect(original).toHaveAttribute("start", "9");
  await expect(middle.locator(":scope > li")).toHaveCount(2);
  await expect(middle.locator(":scope > li").first().locator("strong")).toHaveText("Second");
  await expect(middle.locator("ol")).toHaveAttribute("start", "5");
  await expect(middle.getByRole("link", { name: "Nested link", exact: true })).toHaveAttribute("href", "#native-convert");
  await expect(last).toHaveAttribute("start", "6");
  await expect(last).toHaveAttribute("reversed", "");
  await expect(last.locator(":scope > li")).toHaveText(["Fourth entry", "Fifth entry"]);
  await expect(canvas.locator("#native-convert")).toHaveCount(1);
  await expect(canvas.getByText("Neighbor stays in place", { exact: true })).toBeVisible();
  await expect(inspector.getByRole("textbox", { name: "Text", exact: true })).toHaveText("Second entry");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(original.locator(":scope > li")).toHaveCount(5);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(last).toHaveAttribute("start", "6");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(middle.getByRole("link", { name: "Nested link", exact: true })).toHaveAttribute("href", "#native-convert");
  await expect(last.locator(":scope > li")).toHaveText(["Fourth entry", "Fifth entry"]);
  const exported = await call("ExportAs", id, "html");
  expect(exported.artifacts).toHaveLength(1);
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const guest = await context.newPage();
    await guest.goto("/__e2e__/converted-list/");
    await expect(guest.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(guest.locator("ol#native-convert")).toHaveAttribute("start", "9");
    const guestMiddle = guest.locator("ol#native-convert + ul.list");
    await expect(guestMiddle.locator(":scope > li")).toHaveCount(2);
    await expect(guestMiddle.getByRole("link", { name: "Nested link", exact: true })).toHaveAttribute("href", "#native-convert");
    await expect(guestMiddle.locator("ol")).toHaveAttribute("start", "5");
    const guestLast = guest.locator("ol#native-convert + ul.list + ol.list");
    await expect(guestLast).toHaveAttribute("start", "6");
    await expect(guestLast.locator(":scope > li")).toHaveText(["Fourth entry", "Fifth entry"]);
    await expect(guest.locator("[data-studiora-list-copy], [contenteditable]")).toHaveCount(0);
  } finally {
    await context.close();
  }
  await selectSecond("page:home/1");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();
  const frenchInspector = page.getByRole("complementary", { name: "Inspecteur" });
  await frenchInspector.getByRole("tab", { name: "Contenu", exact: true }).click();
  await frenchInspector.getByRole("button", { name: "Changer le type de liste…", exact: true }).press("Enter");
  await expect(page.getByRole("dialog", { name: "Changer le type de liste", exact: true }).getByLabel("Premier élément", { exact: true })).toHaveValue("1");
});
