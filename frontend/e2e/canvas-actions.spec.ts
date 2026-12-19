import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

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
  await expect(context.getByRole("menuitem", { name: "Delete selected element" })).toBeFocused();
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
  await expect(choices.getByRole("button", { name: "Heading" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  expect((await call("LoadWorkspace", project)).design).toEqual(before);
  await add.press("Enter");
  await choices.getByRole("button", { name: "Heading" }).click();
  await expect(box.getByRole("heading")).toHaveCount(1);
  await expect(add).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(box.getByRole("heading")).toHaveCount(0);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();
  await box.click();
  const addFrench = page.getByRole("button", { name: "Ajouter du contenu au conteneur vide", exact: true });
  await addFrench.press("Enter");
  await page.getByRole("group", { name: "Ajouter du contenu au conteneur vide" }).getByRole("button", { name: "Titre", exact: true }).click();
  await expect(box.getByRole("heading")).toHaveCount(1);
  await expect(page.getByText("Toutes les modifications sont enregistrées")).toBeVisible();
  await expect.poll(async () => (await call("LoadWorkspace", project)).design.pages[0].nodes[0].children?.[0]?.type).toBe("heading");
  await page.reload();
  await expect(box.getByRole("heading")).toHaveCount(1);
  const result = await call("ExportAs", project, "html");
  expect(result.artifacts).toHaveLength(1);
  await page.goto("/__e2e__/fill-an-empty-box/");
  await expect(page.locator("#empty-box").getByRole("heading")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Add content to empty container|Ajouter du contenu au conteneur vide/ })).toHaveCount(0);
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

test("saved and recent sections use the same exact gap without writing on cancel", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  await createProject(page, "Saved gap fixture");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const section = (anchor: string) => ({ type: "group", props: { tag: "section", anchor, minHeight: "5rem" },
    children: [{ type: "paragraph", props: { text: `Content at ${anchor}` } }] });
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  design.pages![0].nodes = [section("first-gap"), section("second-gap")];
  expect((await call("SaveDesign", project, design)).saved).toBe(true);
  const original = (await call("LoadWorkspace", project)).design;
  await call("SaveToLibrary", project, "Gap reusable example", { ...section("chosen-saved"),
    children: [{ type: "paragraph", props: { text: "A section kept for later." } }] });
  await call("SaveToLibrary", project, "Gap ineligible slot", { type: "group", props: { tag: "section", sectionSlot: "body" } });
  await page.reload();
  const canvas = page.frameLocator("iframe.canvas");
  const add = page.getByRole("button", { name: "Add section between these sections" });
  const chooser = page.getByRole("dialog", { name: "Section library", exact: true });
  const open = async () => {
    await canvas.locator("#first-gap").click();
    await add.click();
    await expect(chooser).toBeVisible();
  };
  await open();
  await chooser.getByRole("button", { name: "Saved", exact: true }).click({ timeout: 3500 });
  const option = chooser.getByRole("button", { name: "Insert Gap reusable example", exact: true });
  await expect(option).toBeVisible();
  await expect(chooser.getByText("Gap ineligible slot")).toHaveCount(0);
  await chooser.getByRole("button", { name: "Close", exact: true }).click();
  await expect(add).toBeFocused();
  expect((await call("LoadWorkspace", project)).design).toEqual(original);
  await open();
  await chooser.getByRole("button", { name: "Saved", exact: true }).click();
  await option.click();
  await expect(canvas.locator("#first-gap + #chosen-saved + #second-gap")).toHaveCount(1);
  await expect.poll(async () => (await call("LoadWorkspace", project)).design.pages[0].nodes.length).toBe(3);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(canvas.locator("#first-gap + #second-gap")).toHaveCount(1);
  await expect.poll(async () => (await call("LoadWorkspace", project)).design.pages[0].nodes.length).toBe(2);
  await open();
  await chooser.getByRole("button", { name: "Recent", exact: true }).click();
  await option.click();
  await expect(canvas.locator("#first-gap + #chosen-saved + #second-gap")).toHaveCount(1);
  const saved = (await call("LoadWorkspace", project)).design;
  expect(saved.pages[0].nodes).toHaveLength(3);
  await page.reload();
  await expect(canvas.locator("#first-gap + #chosen-saved + #second-gap")).toHaveCount(1);
  await open();
  await chooser.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(option).toBeVisible();
  const concurrent = (await call("LoadWorkspace", project)).design;
  concurrent.pages[0].nodes[0].children[0].props.text = "A second editor saved this.";
  expect((await call("SaveDesign", project, concurrent)).saved).toBe(true);
  await option.click();
  await expect(chooser.getByRole("alert")).toContainText("The saved page changed");
  await expect(option).toBeDisabled();
  const kept = (await call("LoadWorkspace", project)).design;
  expect(kept.pages[0].nodes).toHaveLength(3);
  expect(kept.pages[0].nodes[0].children[0].props.text).toBe("A second editor saved this.");
  expect((await call("ExportAs", project, "html")).artifacts).toHaveLength(1);
  await page.goto("/__e2e__/saved-gap-fixture/");
  await expect(page.locator("#first-gap + #chosen-saved + #second-gap")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Add section between these sections" })).toHaveCount(0);
});
