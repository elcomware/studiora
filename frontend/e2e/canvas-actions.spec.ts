import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";
import type { Doc, DNode } from "../src/studio/doc";

test.beforeEach(({ page }) => withTools(page));

test("left-click selects and right-click opens block actions, without reloading", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Canvas Actions");

  const frame = page.locator("iframe.canvas");
  const canvas = frame.contentFrame();
  const heading = canvas.getByRole("heading", { name: "What we do" });
  await expect(heading).toBeVisible();
  await frame.evaluate((iframe: HTMLIFrameElement) => {
    Object.assign(iframe, { originalDocument: iframe.contentDocument });
  });
  const context = page.getByRole("menu", { name: "Element actions" });
  await heading.click();
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
  await expect(context).toHaveCount(0);
  await heading.click({ button: "right" });
  await expect(context).toBeVisible();
  await expect(context.getByRole("menuitem", { name: "Add near selected element" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(context.getByRole("menuitem", { name: "Copy" })).toBeFocused();
  await expect(context.getByRole("menuitem", { name: "Delete selected element" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(context).toHaveCount(0);
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
  await page.keyboard.press("Shift+F10");
  await expect(context).toBeVisible();
  await page.keyboard.press("Escape");
  const remove = page.getByRole("button", { name: "Delete selected element" });
  await expect(remove).toBeVisible({ timeout: 3000 });
  const bounds = (await frame.boundingBox())!;
  const dock = (await page.locator(".canvas-action-dock").boundingBox())!;
  const button = (await remove.boundingBox())!;
  expect(dock.y).toBeGreaterThanOrEqual(bounds.y + bounds.height);
  expect(button.x).toBeGreaterThanOrEqual(dock.x);
  expect(button.y).toBeGreaterThanOrEqual(dock.y);
  expect(button.x + button.width).toBeLessThanOrEqual(dock.x + dock.width);
  expect(button.y + button.height).toBeLessThanOrEqual(dock.y + dock.height);

  // The actions belong to the bottom bar, beside the name of what they act on.
  await expect(page.locator(".device-tabs").getByRole("group", { name: "Selected element actions" })).toContainText("Heading");

  const add = page.getByRole("button", { name: "Add near selected element" });
  await expect(add).toBeVisible();
  await heading.click({ button: "right" });
  await context.getByRole("menuitem", { name: "Add near selected element" }).click();
  const picker = page.getByRole("dialog", { name: "Add container" });
  await expect(picker).toBeVisible();
  await expect(picker.locator('[data-container-choice="group"]')).toBeEnabled();
  await picker.getByRole("button", { name: "Close", exact: true }).click();
  await expect(heading).toHaveAttribute("data-studiora-selected", "");

  const editor = page.getByRole("textbox", { name: "Text", exact: true });
  await editor.focus();
  await page.keyboard.press("End");
  await page.keyboard.press("Delete");
  await expect(heading).toHaveCount(1);

  await heading.click({ button: "right" });
  await context.getByRole("menuitem", { name: "Delete selected element" }).click();
  await expect(context).toHaveCount(0);
  await expect(heading).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(heading).toHaveCount(1);
  await heading.click();
  const columns = page.locator(".editor-page-structure").getByRole("button", { name: /^Columns(?: |$)/ }).first();
  await columns.click();
  await page.keyboard.press("Delete");
  const confirmation = page.getByRole("alertdialog", { name: /everything inside it/ });
  await expect(confirmation).toBeVisible();
  await confirmation.press("Escape");
  await expect(heading).toHaveCount(1);
  await heading.click();
  await page.keyboard.press("Delete");
  await expect(heading).toHaveCount(0);

  expect(await frame.evaluate((iframe: HTMLIFrameElement & { originalDocument?: Document }) =>
    iframe.originalDocument === iframe.contentDocument,
  )).toBe(true);
});

test("table rows and cells stay fully clickable beside one another", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Tight table cells");
  const canvas = page.frameLocator("iframe.canvas");
  await canvas.getByRole("heading", { name: "What we do" }).click();
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await page.locator('[data-command="insert-table"]').click();
  const monday = canvas.locator("figure.table td", { hasText: "Monday" });
  await monday.click();
  await expect(monday).toHaveAttribute("data-studiora-selected", "");
  await ribbon.getByRole("tab", { name: "Table Layout", exact: true }).click();
  await page.locator('[data-command="row-below"]').click();
  // Row and column edits remain in the Table ribbon. A floating toolbar
  // above a 17px cell must never steal clicks from the cell above it.
  await expect(page.getByRole("group", { name: "Selected element actions" })).toHaveCount(0);
  await monday.click();
  await expect(monday).toHaveAttribute("data-studiora-selected", "");
  await page.locator('[data-command="col-right"]').click();
  await expect(canvas.locator("figure.table tr").first().locator("th, td")).toHaveCount(3);
});

test("physical clicks select every neighboring block on a dense canvas without opening actions", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Dense canvas blocks");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  const tight = { boxWidth: "122px", margin: "0px" };
  design.pages.find(node => node.id === "about")!.nodes = [
    { type: "heading", props: { ...tight, anchor: "tight-heading", text: "Read this", level: "2", fontSize: "21px", lineHeight: "1.15" } },
    { type: "separator", props: { ...tight, anchor: "tight-line" } },
    { type: "heading", props: { ...tight, anchor: "tight-next", text: "Next part", level: "2", fontSize: "21px", lineHeight: "1.15" } },
    { type: "paragraph", props: { ...tight, anchor: "tight-text", text: "More info", lineHeight: "1.15" } },
  ];
  const saved = await call("SaveDesign", project, design);
  expect(saved.issues).toEqual([]);
  expect(saved.saved).toBe(true);
  await page.reload();
  await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: "About", exact: true }).click();
  const canvas = page.frameLocator("iframe.canvas");
  const controls = page.getByRole("group", { name: "Selected element actions" });
  const pick = async (id: string) => {
    const block = canvas.locator(`#${id}`);
    await expect(block).toBeVisible();
    const rect = (await block.boundingBox())!;
    const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    const hostHit = await page.evaluate(({ x, y }) => {
      const hit = document.elementFromPoint(x, y);
      return { tag: hit?.tagName, action: hit?.closest("button")?.getAttribute("aria-label") };
    }, point);
    await page.mouse.click(point.x, point.y);
    const click = `Clicking ${id} at ${JSON.stringify(point)} hit ${JSON.stringify(hostHit)}`;
    await expect(page.getByRole("dialog"), click).toHaveCount(0);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(block, click).toHaveAttribute("data-studiora-selected", "");
  };
  for (const width of [1366, 1024, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const frame = page.locator("iframe.canvas");
    // Fit is recalculated by ResizeObserver. Compare selections only after
    // the new window width has actually reached the rendered canvas.
    await expect.poll(() => frame.evaluate((iframe: HTMLIFrameElement) => {
      const pan = iframe.closest(".canvas-pan")!;
      return Math.abs(iframe.getBoundingClientRect().width - Math.min(iframe.clientWidth, pan.clientWidth));
    })).toBeLessThan(1);
    const before = await frame.boundingBox();
    for (const id of ["tight-line", "tight-heading", "tight-next", "tight-text", "tight-line"]) {
      await pick(id);
      expect(await frame.boundingBox()).toEqual(before);
      await expect(controls.getByRole("button", { name: "Add near selected element" })).toBeVisible();
    }
  }
  await controls.getByRole("button", { name: "Add near selected element" }).click();
  const picker = page.getByRole("dialog", { name: "Add container" });
  await expect(picker).toBeVisible();
  await picker.getByRole("button", { name: "Close", exact: true }).click();
  await expect(canvas.locator("#tight-line")).toHaveAttribute("data-studiora-selected", "");
});

test("empty canvas section suggests legal content without writing until chosen", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  await createProject(page, "Fill an empty box");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  design.pages![0].nodes = [{ type: "group", props: { tag: "section", anchor: "empty-box", minHeight: "5rem" } }];
  expect((await call("SaveDesign", project, design)).saved).toBe(true);
  const before = (await call("LoadWorkspace", project)).design;
  await page.reload();
  const box = page.frameLocator("iframe.canvas").locator("#empty-box");
  await box.click();
  const add = page.getByRole("button", { name: "Add content to empty container" });
  await expect(add).toBeVisible();
  await add.focus();
  await add.press("Enter");
  const choices = page.getByRole("group", { name: "Add content to empty container" });
  const search = choices.getByRole("searchbox", { name: "Search elements" });
  await expect(search).toBeFocused();
  await search.fill("table row");
  await expect(choices.getByRole("status")).toHaveText("No matching elements");
  await expect(choices.getByRole("button")).toHaveCount(0);
  await search.fill("head");
  await expect(choices.getByRole("button", { name: "Heading", exact: true })).toBeVisible();
  await expect(choices.getByRole("button")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  expect((await call("LoadWorkspace", project)).design).toEqual(before);
  await add.press("Enter");
  await search.fill("quot");
  await search.press("Enter");
  await expect(box.locator("blockquote")).toHaveCount(1);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  // Select the exact container, not its newly inserted quote.
  await page.locator('button[data-outline-path="page:home/0"]').click();
  await expect(box).toHaveAttribute("data-studiora-selected", "");
  const addInside = page.getByRole("button", { name: "Add inside this container", exact: true });
  await addInside.press("Enter");
  const inside = page.getByRole("group", { name: "Add inside this container", exact: true });
  await expect(inside.getByRole("button").first()).toHaveText("Quote");
  const bounds = (await inside.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
  const insideSearch = inside.getByRole("searchbox", { name: "Search elements" });
  await insideSearch.fill("head");
  await insideSearch.press("ArrowDown");
  const headingChoice = inside.getByRole("button", { name: "Heading", exact: true });
  await expect(headingChoice).toBeFocused();
  await headingChoice.press("Enter");
  await expect(box.locator("blockquote + h2")).toHaveCount(1);
  await expect(add).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(box.getByRole("heading")).toHaveCount(0);
  await expect(box.locator("blockquote")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(box.locator("blockquote")).toHaveCount(0);
  // The save acknowledgement must not disable the empty container action.
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();
  await box.click();
  const addFrench = page.getByRole("button", { name: "Ajouter du contenu au conteneur vide", exact: true });
  await addFrench.press("Enter");
  const french = page.getByRole("group", { name: "Ajouter du contenu au conteneur vide" });
  await expect(french.getByRole("button").first()).toHaveText("Titre");
  const frenchSearch = french.getByRole("searchbox", { name: "Rechercher un élément" });
  await frenchSearch.fill("titre");
  await frenchSearch.press("Enter");
  await expect(box.getByRole("heading")).toHaveCount(1);
  await expect(page.getByText("Tout est enregistré")).toBeVisible();
  await expect.poll(async () => (await call("LoadWorkspace", project)).design.pages[0].nodes[0].children?.[0]?.type).toBe("heading");
  await page.reload();
  await expect(box.getByRole("heading")).toHaveCount(1);
  await page.locator('button[data-outline-path="page:home/0"]').click();
  const filledFrench = page.getByRole("button", { name: "Ajouter dans ce conteneur", exact: true });
  await filledFrench.press("Enter");
  const filledChoices = page.getByRole("group", { name: "Ajouter dans ce conteneur", exact: true });
  await expect(filledChoices.getByRole("button").first()).toHaveText("Titre");
  await page.keyboard.press("Escape");
  await expect(filledFrench).toBeFocused();
  await filledFrench.press("Enter");
  const savedBeforeList = (await call("LoadWorkspace", project)).design;
  const filledSearch = filledChoices.getByRole("searchbox", { name: "Rechercher un élément" });
  await filledSearch.fill("liste de definitions");
  const definition = filledChoices.getByRole("button", { name: "Liste de définitions", exact: true });
  await expect(definition).toBeVisible();
  expect((await call("LoadWorkspace", project)).design).toEqual(savedBeforeList);
  await filledSearch.press("Enter");
  await expect(box.locator("h2 + dl dt")).toHaveCount(1);
  await expect(box.locator("dl dd")).toHaveCount(1);
  await expect(page.getByText("Tout est enregistré")).toBeVisible();
  const stored = (await call("LoadWorkspace", project)).design.pages[0].nodes[0].children as DNode[];
  expect(stored.map(node => node.type)).toEqual(["heading", "description-list"]);
  await page.reload();
  await expect(box.locator("h2 + dl dd")).toHaveCount(1);
  const result = await call("ExportAs", project, "html");
  expect(result.artifacts).toHaveLength(1);
  await page.goto("/__e2e__/fill-an-empty-box/");
  await expect(page.locator("#empty-box").getByRole("heading")).toHaveCount(1);
  await expect(page.locator("#empty-box h2 + dl dt")).toHaveCount(1);
  await expect(page.locator("#empty-box h2 + dl dd")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Add content to empty container|Ajouter du contenu au conteneur vide|Add inside this container|Ajouter dans ce conteneur/ })).toHaveCount(0);
});

test("contextual insertion offers only typed list items and edits the exact uncovered grid cell", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/");
  await createProject(page, "Context destinations");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  const cell = (props: Record<string, string> = {}) => ({ type: "group", props: { gridCell: "true", ...props } });
  design.pages![0].nodes = [
    { type: "list", props: { anchor: "context-list" }, children: [{ type: "list-item", props: { text: "Keep this point" } }] },
    { type: "group", props: { anchor: "context-grid", layout: "grid", gridColumns: "2", gridRows: "2" },
      children: [cell({ gridColumnSpan: "2", anchor: "context-wide" }), cell(), cell({ anchor: "context-chosen", minHeight: "4rem" }), cell({ anchor: "context-other" })] },
  ];
  expect((await call("SaveDesign", project, design)).saved).toBe(true);
  const baseline = (await call("LoadWorkspace", project)).design;
  await page.reload();
  const canvas = page.frameLocator("iframe.canvas");
  const list = canvas.locator("#context-list");
  const chooseOutline = (path: string) => page.locator(`button[data-outline-path="${path}"]`).click();
  await chooseOutline("page:home/0");
  await expect(list).toHaveAttribute("data-studiora-selected", "");
  const inside = page.getByRole("button", { name: "Add inside this container", exact: true });
  await expect(inside).toBeVisible();
  await inside.press("Enter");
  const picker = page.getByRole("group", { name: "Add inside this container", exact: true });
  const input = picker.getByRole("searchbox", { name: "Search elements" });
  await expect(picker.getByRole("button")).toHaveCount(1);
  await input.fill("heading");
  await expect(picker.getByRole("status")).toHaveText("No matching elements");
  await input.press("Enter");
  expect((await call("LoadWorkspace", project)).design).toEqual(baseline);
  await input.fill("list item");
  await input.press("Enter");
  await expect(list.locator(":scope > li")).toHaveCount(2);
  await expect(list.locator(":scope > li").first()).toContainText("Keep this point");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();

  await chooseOutline("page:home/1");
  await expect(canvas.locator("#context-grid")).toHaveAttribute("data-studiora-selected", "");
  await expect(inside).toHaveCount(0);
  const chosen = canvas.locator("#context-chosen");
  await chosen.click();
  await expect(chosen).toHaveAttribute("data-studiora-selected", "");
  const add = page.getByRole("button", { name: "Add content to empty container", exact: true });
  await add.press("Enter");
  const cellPicker = page.getByRole("group", { name: "Add content to empty container", exact: true });
  await expect(cellPicker.getByRole("button", { name: "List item", exact: true })).toHaveCount(0);
  const search = cellPicker.getByRole("searchbox", { name: "Search elements" });
  await search.fill("heading");
  await search.press("Enter");
  await expect(chosen.getByRole("heading")).toHaveCount(1);
  await expect(canvas.locator("#context-wide,#context-other").getByRole("heading")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(chosen.getByRole("heading")).toHaveCount(0);
  await expect(list.locator(":scope > li")).toHaveCount(2);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await chosen.click();
  await add.press("Enter");
  await cellPicker.getByRole("button", { name: "Heading", exact: true }).click();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await expect.poll(async () => (await call("LoadWorkspace", project)).design.pages[0].nodes[1].children[2].children?.[0]?.type).toBe("heading");
  await page.reload();
  await expect(chosen.getByRole("heading")).toHaveCount(1);
  expect((await call("ExportAs", project, "html")).artifacts).toHaveLength(1);
  await page.goto("/__e2e__/context-insert/");
  await expect(page.locator("#context-list > li")).toHaveCount(2);
  await expect(page.locator("#context-chosen").getByRole("heading")).toHaveCount(1);
  await expect(page.locator("#context-wide,#context-other").getByRole("heading")).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Search elements" })).toHaveCount(0);
});

for (const hostInput of [false, true]) {
  test(`a hovered or selected section boundary inserts at the chosen gap (${hostInput ? "host plane" : "iframe"})`, async ({ page }) => {
    if (hostInput) await page.addInitScript(() => {
      Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 AppleWebKit/605.1.15 Safari/605.1.15" });
    });
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/");
    await createProject(page, hostInput ? "Exact section gap host" : "Exact section gap");
    const project = new URL(page.url()).searchParams.get("studio");
    const call = async (method: string, ...args: unknown[]) => {
      const id = [...`studiora/internal/presentation/desktop.API.${method}`]
        .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
      const response = await page.request.post(`/call/${id}`, { data: args });
      expect(response.ok()).toBe(true);
      return response.json();
    };
    const { design }: { design: Doc } = await call("LoadWorkspace", project);
    design.pages![0].nodes = ["before-gap", "after-gap"].map(anchor => ({
      type: "group", props: { tag: "section", anchor, minHeight: "5rem" },
    }));
    expect((await call("SaveDesign", project, design)).saved).toBe(true);
    const before = (await call("LoadWorkspace", project)).design;
    await page.reload();
    await expect(page.locator(".canvas-input-plane")).toHaveCount(hostInput ? 1 : 0);
    const canvas = page.frameLocator("iframe.canvas");
    const lead = canvas.locator("#before-gap");
    const add = page.getByRole("button", { name: "Add section between these sections" });
    const sectionLibrary = page.getByRole("dialog", { name: "Section library", exact: true });
    await expect(lead).toBeVisible();
    const beforeBox = (await lead.boundingBox())!;
    const afterBox = (await canvas.locator("#after-gap").boundingBox())!;
    const x = (Math.max(beforeBox.x, afterBox.x) + Math.min(beforeBox.x + beforeBox.width, afterBox.x + afterBox.width)) / 2;
    const y = (beforeBox.y + beforeBox.height + afterBox.y) / 2;
    await page.mouse.move(x, beforeBox.y + beforeBox.height / 2);
    await expect(add).toHaveCount(0);
    await page.mouse.move(x, y);
    await expect(add).toBeVisible({ timeout: 3000 });
    await add.click();
    await expect(sectionLibrary).toBeVisible();
    await sectionLibrary.getByRole("button", { name: "Close", exact: true }).click();
    await expect(add).toBeFocused();
    await page.mouse.move(x, beforeBox.y + beforeBox.height / 2);
    await expect(add).toBeFocused();
    expect((await call("LoadWorkspace", project)).design).toEqual(before);
    await add.click();
    await sectionLibrary.getByRole("button", { name: "Insert section", exact: true }).click();
    await expect(canvas.locator("#before-gap + section + #after-gap")).toHaveCount(1);
    await page.getByRole("button", { name: "Undo", exact: true }).first().click();
    await expect(canvas.locator("#before-gap + #after-gap")).toHaveCount(1);
    const pickLead = async () => {
      const box = (await lead.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    };
    await pickLead();
    await add.press("Enter");
    await expect(sectionLibrary).toBeVisible();
    await sectionLibrary.getByRole("button", { name: "Close", exact: true }).click();
    await expect(add).toBeFocused();
    await expect(canvas.locator("#before-gap + #after-gap")).toHaveCount(1);
    await add.click();
    await sectionLibrary.getByRole("button", { name: "Insert section", exact: true }).click();
    await expect(canvas.locator("#before-gap + section + #after-gap")).toHaveCount(1);
    await page.getByRole("button", { name: "Undo", exact: true }).first().click();
    await expect(canvas.locator("#before-gap + #after-gap")).toHaveCount(1);
    await pickLead();
    await add.click();
    await sectionLibrary.getByRole("button", { name: "Insert section", exact: true }).click();
    await expect.poll(async () => (await call("LoadWorkspace", project)).design.pages[0].nodes.length).toBe(3);
    const saved: Doc = (await call("LoadWorkspace", project)).design;
    const inserted = saved.pages![0].nodes![1];
    inserted.props!.anchor = "confirmed-insert";
    // Finish this disposable fixture’s draft copy before testing real export.
    const review = (node: typeof inserted) => {
      if (node.props?.sectionSample) {
        node.props.text = "Reviewed section content";
        delete node.props.sectionSample;
      }
      node.children?.forEach(review);
    };
    review(inserted);
    expect((await call("SaveDesign", project, saved)).saved).toBe(true);
    expect((await call("ExportAs", project, "html")).artifacts).toHaveLength(1);
    await page.goto(hostInput ? "/__e2e__/exact-section-gap-host/" : "/__e2e__/exact-section-gap/");
    await expect(page.locator("#before-gap + #confirmed-insert + #after-gap")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Add section between these sections" })).toHaveCount(0);
  });
}
