import { expect, test } from "@playwright/test";
import type { Doc } from "../src/studio/doc";
import { createProject } from "./fixtures/create-project";

test("cosmetic markers stay editable without changing ordered list numbering", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "List marker practice");
  const iframe = page.locator("iframe.canvas");
  const canvas = iframe.contentFrame();
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  await iframe.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforeMarkers: el.contentDocument }));
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-list"]').click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const tabs = inspector.getByRole("tablist", { name: "Element properties" });
  await tabs.getByRole("tab", { name: "Content", exact: true }).click();
  const marker = inspector.getByRole("combobox", { name: "Marker style" });
  await expect(marker).toHaveCount(0);
  await tabs.getByRole("tab", { name: "Appearance" }).click();
  await marker.selectOption("check");
  const bullets = canvas.locator("ul.list.studiora-marker-check");
  await expect(bullets.getByRole("listitem")).toHaveText(["First point", "Second point"]);
  await expect(bullets.getByRole("listitem").first()).toHaveCSS("list-style-type", '"✓  "');
  await expect(page.getByText("All changes saved")).toBeVisible();

  await tabs.getByRole("tab", { name: "Content", exact: true }).click();
  const ordered = inspector.getByLabel("Numbered", { exact: true });
  await ordered.selectOption("true");
  await inspector.getByLabel("Start at", { exact: true }).fill("7");
  const numbered = canvas.locator("ol.list");
  await expect(numbered).toHaveAttribute("start", "7");
  await expect(numbered.getByRole("listitem").first()).toHaveCSS("list-style-type", "decimal");
  await tabs.getByRole("tab", { name: "Appearance" }).click();
  await expect(marker).toBeDisabled();
  await expect(marker).toHaveValue("check");

  await tabs.getByRole("tab", { name: "Content", exact: true }).click();
  await ordered.selectOption("");
  await expect(bullets).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await iframe.evaluate((el: HTMLIFrameElement & { beforeMarkers?: Document }) =>
    el.beforeMarkers === el.contentDocument,
  )).toBe(true);

  await page.reload();
  await expect(bullets.getByRole("listitem").first()).toHaveCSS("list-style-type", '"✓  "');
});

test("palette and relative marker size do not restyle list copy or renumber an ordered list", async ({ page }) => {
  await page.setViewportSize({width:1366,height:900});
  await page.goto("/");
  await createProject(page, "Independent marker appearance");
  await page.getByRole("tab", {name:"Elements",exact:true}).click();
  await page.locator('[data-command="insert-list"]').click();
  const inspector = page.getByRole("complementary", {name:"Inspector"});
  const tabs = inspector.getByRole("tablist", {name:"Element properties"});
  await tabs.getByRole("tab", {name:"Appearance",exact:true}).click();
  const colour = inspector.getByRole("combobox", {name:"Marker colour",exact:true});
  const size = inspector.getByRole("combobox", {name:"Marker size",exact:true});
  await colour.selectOption("accent");
  await size.selectOption("large");
  const canvas = page.frameLocator("iframe.canvas");
  const styled = canvas.locator("ul.studiora-marker-color-accent.studiora-marker-size-large");
  const actual = (item: Element) => {
    const text = getComputedStyle(item), marker = getComputedStyle(item, "::marker");
    return {textColor:text.color, textSize:parseFloat(text.fontSize), markerColor:marker.color, markerSize:parseFloat(marker.fontSize)};
  };
  const content = styled.getByRole("listitem").first();
  await expect(content).toBeVisible();
  const css = await content.evaluate(actual);
  expect(css.markerColor).toBe("rgb(56, 88, 233)");
  expect(css.textColor).not.toBe(css.markerColor);
  expect(css.markerSize).toBeCloseTo(css.textSize * 1.25, 1);
  await tabs.getByRole("tab", {name:"Content",exact:true}).click();
  await inspector.getByLabel("Numbered", {exact:true}).selectOption("true");
  await inspector.getByLabel("Start at", {exact:true}).fill("7");
  const numbered = canvas.locator("ol.studiora-marker-color-accent.studiora-marker-size-large");
  await expect(numbered).toHaveAttribute("start","7");
  await expect(numbered.getByRole("listitem").first()).toHaveCSS("list-style-type","decimal");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(numbered).toHaveAttribute("start","7");
  expect((await numbered.getByRole("listitem").first().evaluate(actual)).markerColor).toBe(css.markerColor);
});

test("marker gap moves list text inward without moving the list edge or renumbering in LTR and RTL", async ({ page }) => {
  await page.setViewportSize({width:1440,height:960});
  await page.goto("/");
  await createProject(page, "Independent marker gap");
  await page.getByRole("tab", {name:"Elements",exact:true}).click();
  await page.locator('[data-command="insert-list"]').click();
  const inspector = page.getByRole("complementary", {name:"Inspector"});
  const tabs = inspector.getByRole("tablist", {name:"Element properties"});
  await tabs.getByRole("tab", {name:"Content",exact:true}).click();
  await inspector.getByLabel("Numbered", {exact:true}).selectOption("true");
  await inspector.getByLabel("Start at", {exact:true}).fill("7");
  await tabs.getByRole("tab", {name:"Appearance",exact:true}).click();
  const gap = inspector.getByRole("combobox", {name:"Space after marker",exact:true});
  const canvas = page.frameLocator("iframe.canvas");
  const list = canvas.locator("ol.list");
  const item = list.getByRole("listitem").first();
  const measure = (el: Element) => {
    const style = getComputedStyle(el), itemBox = el.getBoundingClientRect();
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    return { font: parseFloat(style.fontSize), inward: style.direction === "rtl" ? itemBox.right - text.right : text.left - itemBox.left,
      direction:style.direction, left: itemBox.left, right: itemBox.right };
  };
  await expect(gap).toBeVisible();
  const baseline = await item.evaluate(measure);
  await gap.selectOption("wide");
  await expect(list).toHaveClass(/studiora-marker-gap-wide/);
  await expect(list).toHaveAttribute("start","7");
  const spaced = await item.evaluate(measure);
  expect(spaced.left).toBeCloseTo(baseline.left,1);
  expect(spaced.inward - baseline.inward).toBeCloseTo(baseline.font * 0.5,1);
  expect(spaced.font).toBe(baseline.font);
  await page.getByRole("tab", {name:"View",exact:true}).click();
  await page.locator('[data-command="view-rtl"]').click();
  await expect.poll(async () => (await item.evaluate(measure)).direction).toBe("rtl");
  const spacedRTL = await item.evaluate(measure);
  await gap.selectOption("");
  await expect(list).not.toHaveClass(/studiora-marker-gap-/);
  const normalRTL = await item.evaluate(measure);
  expect(spacedRTL.right).toBeCloseTo(normalRTL.right,1);
  expect(spacedRTL.inward - normalRTL.inward).toBeCloseTo(normalRTL.font * 0.5,1);
  await gap.selectOption("wide");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(list).toHaveClass(/studiora-marker-gap-wide/);
  await expect(list).toHaveAttribute("start","7");
});

test("centres an opted-in decorative arrow on the first line without replacing numbered markers", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await createProject(page, "Optical arrow list");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-list"]').click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const tabs = inspector.getByRole("tablist", { name: "Element properties" });
  await tabs.getByRole("tab", { name: "Appearance", exact: true }).click();
  const marker = inspector.getByRole("combobox", { name: "Marker style", exact: true });
  const alignment = inspector.getByRole("combobox", { name: "Marker alignment", exact: true });
  await marker.selectOption("arrow");
  await expect(alignment).toHaveValue("");
  const canvas = page.frameLocator("iframe.canvas");
  const list = canvas.locator("ul.studiora-marker-arrow");
  const item = list.getByRole("listitem").first();
  const measure = (element: Element) => {
    const el = getComputedStyle(element), pseudo = getComputedStyle(element, "::before");
    return { dir: el.direction, color: el.color, line: parseFloat(el.lineHeight), glyph: pseudo.backgroundColor,
      start: parseFloat(pseudo.insetBlockStart), height: parseFloat(pseudo.height), transform: pseudo.transform,
      native: getComputedStyle(element, "::marker").color, content: pseudo.content };
  };
  expect((await item.evaluate(measure)).content).toBe("none");
  await inspector.getByRole("combobox", { name: "Marker colour", exact: true }).selectOption("accent");
  await inspector.getByRole("combobox", { name: "Marker size", exact: true }).selectOption("large");
  await alignment.press("ArrowDown");
  await expect(list).toHaveClass(/studiora-marker-optical/);
  await expect(list.getByRole("listitem")).toHaveText(["First point", "Second point"]);
  const visible = await item.evaluate(measure);
  expect(visible.native).toBe("rgba(0, 0, 0, 0)");
  expect(visible.glyph).toBe("rgb(56, 88, 233)");
  expect(visible.color).not.toBe(visible.glyph);
  expect(visible.start + visible.height / 2).toBeCloseTo(visible.line / 2, 1);
  await page.getByRole("tab", { name: "View", exact: true }).click();
  await page.locator('[data-command="view-rtl"]').click();
  await expect.poll(async () => (await item.evaluate(measure)).dir).toBe("rtl");
  expect((await item.evaluate(measure)).transform).toBe("matrix(-1, 0, 0, 1, 0, 0)");
  await page.emulateMedia({ forcedColors: "active" });
  expect((await item.evaluate(measure)).content).toBe("none");
  expect((await item.evaluate(measure)).native).not.toBe(visible.native);
  await page.emulateMedia({ forcedColors: "none", media: "print" });
  expect((await item.evaluate(measure)).content).toBe("none");
  await page.emulateMedia({ media: "screen" });
  await tabs.getByRole("tab", { name: "Content", exact: true }).click();
  const numbered = inspector.getByLabel("Numbered", { exact: true });
  await numbered.selectOption("true");
  await inspector.getByLabel("Start at", { exact: true }).fill("7");
  const numbers = canvas.locator("ol.list");
  await expect(numbers).toHaveAttribute("start", "7");
  await expect(numbers).not.toHaveClass(/studiora-marker-optical/);
  await expect(numbers.getByRole("listitem").first()).toHaveCSS("list-style-type", "decimal");
  await numbered.selectOption("");
  await expect(list).toHaveClass(/studiora-marker-optical/);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(list).toHaveClass(/studiora-marker-optical/);
  await expect(list.getByRole("listitem")).toHaveText(["First point", "Second point"]);
});

test("a saved list style protects its palette colour after reopening the project", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/");
  await createProject(page, "Saved marker palette");
  const id = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const key = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${key}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", id);
  design.tokens.colors = [...(design.tokens.colors ?? []), { slug: "writer-jade", name: "Writer jade", value: "#376d62" }];
  design.listStyles = [{ id: "notice", name: "Notice style", levels: [{ bullets: { marker: "arrow", color: "writer-jade" } }] }];
  const first = await call("SaveDesign", id, design);
  expect(first.issues).toEqual([]);
  expect(first.saved).toBe(true);

  const openColors = async () => {
    await page.getByRole("tab", { name: "General", exact: true }).click();
    await page.locator('[data-command="site-colors"]').click();
    return page.getByRole("dialog", { name: "Site colours" });
  };
  await page.reload();
  const dialog = await openColors();
  const remove = dialog.getByRole("button", { name: "Remove Writer jade", exact: true });
  await expect(remove).toBeDisabled();
  await expect(remove).toHaveAttribute("title", "Cannot remove: used 1 time");

  const reopened = (await call("LoadWorkspace", id)).design as Doc;
  expect(reopened.schema).toBe(14);
  expect(reopened.listStyles).toEqual(design.listStyles);
  reopened.listStyles = [];
  const without = await call("SaveDesign", id, reopened);
  expect(without.issues).toEqual([]);
  expect(without.saved).toBe(true);

  await page.reload();
  await openColors();
  await expect(remove).toBeEnabled();
  await remove.click();
  await expect(remove).toHaveCount(0);
  await expect.poll(async () => ((await call("LoadWorkspace", id)).design as Doc).tokens.colors?.some(c => c.slug === "writer-jade")).toBe(false);
  expect(((await call("LoadWorkspace", id)).design as Doc).schema).toBe(14);
});

test("writers save and apply reusable list appearance without changing written content", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 960 });
  await page.goto("/");
  await createProject(page, "Reusable list appearance");
  const id = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const key = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${key}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", id);
  design.pages!.find(p => p.id === "home")!.nodes = [
    { type: "list", props: { marker: "arrow", markerColor: "accent", anchor: "style-source" }, children: [
      {type:"list-item", props:{text:"Source marker"}, children:[
        {type:"list", props:{ordered:"true",numberStyle:"upper-roman",start:"4",reversed:"true"},
          children:[{type:"list-item",props:{text:"Private source number"}}]},
      ]},
    ]},
    { type: "list", props: { marker: "square", anchor: "style-destination" }, children: [
      {type:"list-item", props:{text:"Authored destination",rich:'<a href="#style-destination">Authored destination</a>'}, children:[
        {type:"list", props:{ordered:"true",numberStyle:"decimal",start:"9",reversed:"true"},
          children:[{type:"list-item",props:{text:"Saved target number"}}]},
      ]},
    ]},
  ];
  const prepared=await call("SaveDesign",id,design);
  expect(prepared.issues).toEqual([]);
  expect(prepared.saved).toBe(true);
  await page.reload();
  const canvas=page.frameLocator("iframe.canvas");
  const source=canvas.locator("ul#style-source");
  const target=canvas.locator("ul#style-destination");
  const numbered=target.locator("ol");
  const tool=page.locator('[data-command="list-styles"]');
  const selectListItem=async (label:string)=>{
    const item=canvas.getByText(label,{exact:true});
    await expect(item).toBeVisible();
    await item.scrollIntoViewIfNeeded();
    const box=(await item.boundingBox())!;
    // The visible host input plane receives these coordinates in a scriptless WebKit canvas.
    await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  };
  const openFrom=async (label:string)=>{
    await selectListItem(label);
    await page.getByRole("tab",{name:"Format",exact:true}).click();
    await expect(tool).toBeVisible();
    await tool.click();
    return page.getByRole("dialog",{name:"List styles",exact:true});
  };
  let dialog=await openFrom("Source marker");
  await expect(dialog.getByText("No styles saved for this list kind.")).toBeVisible();
  await dialog.getByLabel("New style name").fill("Workshop markers");
  await dialog.getByRole("button",{name:"Save appearance"}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  await expect(source).toHaveClass(/studiora-marker-arrow/);
  await expect(target).toHaveClass(/studiora-marker-square/);

  dialog=await openFrom("Authored destination");
  await expect(dialog.getByRole("button",{name:"Apply style"})).toBeDisabled();
  await dialog.getByLabel("Saved style",{exact:true}).selectOption({label:"Workshop markers"});
  await dialog.getByRole("button",{name:"Apply style"}).click();
  await expect(dialog).toHaveCount(0);
  await expect(target).toHaveClass(/studiora-marker-arrow/);
  await expect(target.getByRole("link",{name:"Authored destination"})).toHaveAttribute("href","#style-destination");
  await expect(numbered).toHaveAttribute("start","9");
  await expect(numbered).toHaveAttribute("reversed","");
  await expect(numbered.locator("li").first()).toHaveCSS("list-style-type","upper-roman");
  await expect(numbered.getByText("Saved target number")).toBeVisible();
  await expect(target.getByText("Private source number")).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(target).toHaveClass(/studiora-marker-square/);
  await expect(numbered.locator("li").first()).toHaveCSS("list-style-type","decimal");
  await page.keyboard.press("Control+Shift+z");
  await expect(target).toHaveClass(/studiora-marker-arrow/);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  await page.reload();
  await expect(target).toHaveClass(/studiora-marker-arrow/);
  dialog=await openFrom("Authored destination");
  await expect(dialog.getByRole("option",{name:"Workshop markers"})).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  const after=(await call("LoadWorkspace",id)).design as Doc;
  expect(after.listStyles).toHaveLength(1);
  expect(JSON.stringify(after.listStyles)).not.toMatch(/Source marker|Private source number|Authored destination/);

  dialog=await openFrom("Authored destination");
  await dialog.getByLabel("Saved style",{exact:true}).selectOption({label:"Workshop markers"});
  await dialog.getByRole("button",{name:"Remove saved style",exact:true}).click();
  await dialog.getByRole("button",{name:"Remove style",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(target).toHaveClass(/studiora-marker-arrow/);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  expect(((await call("LoadWorkspace",id)).design as Doc).listStyles ?? []).toHaveLength(0);
  await page.keyboard.press("Control+z");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  expect(((await call("LoadWorkspace",id)).design as Doc).listStyles).toHaveLength(1);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", {name:"Fermer",exact:true}).click();
  await expect(canvas.locator("html")).toHaveAttribute("lang","en");
  await selectListItem("Authored destination");
  await page.getByRole("tab",{name:"Mise en forme",exact:true}).click();
  await expect(tool).toContainText("Styles de liste");
  await tool.click();
  const french=page.getByRole("dialog",{name:"Styles de liste",exact:true});
  await expect(french.getByLabel("Style enregistré",{exact:true})).toBeVisible();
  await expect(french.getByRole("button",{name:"Appliquer le style",exact:true})).toBeDisabled();
});

test("opted-in project styles change only newly inserted lists of the matching kind", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 960 });
  await page.goto("/");
  await createProject(page, "Default native list style");
  const id = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const key = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${key}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", id);
  design.listStyles = [
    {id:"bullet-appearance",name:"Bullet appearance",levels:[{bullets:{marker:"arrow"}}]},
    {id:"number-appearance",name:"Number appearance",levels:[{numbers:{numberStyle:"upper-roman"}}]},
  ];
  design.pages!.find(p => p.id === "home")!.nodes = [
    {type:"list",props:{anchor:"original-bullets",marker:"square"},children:[{type:"list-item",props:{text:"Existing bullet"}}]},
    {type:"list",props:{anchor:"original-numbers",ordered:"true",start:"7"},children:[{type:"list-item",props:{text:"Existing ordinal"}}]},
  ];
  const result=await call("SaveDesign",id,design);
  expect(result.saved).toBe(true);
  await page.reload();
  const canvas=page.frameLocator("iframe.canvas");
  const choose=async(label:string,name:string)=>{
    const item=canvas.getByText(label,{exact:true});
    await expect(item).toBeVisible();
    await item.scrollIntoViewIfNeeded();
    const box=(await item.boundingBox())!;
    await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
    await page.getByRole("tab",{name:"Format",exact:true}).click();
    await page.locator('[data-command="list-styles"]').click();
    const dialog=page.getByRole("dialog",{name:"List styles",exact:true});
    await dialog.getByLabel("Saved style",{exact:true}).selectOption({label:name});
    return dialog;
  };
  let dialog=await choose("Existing bullet","Bullet appearance");
  await dialog.getByRole("button",{name:"Use for new lists",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  dialog=await choose("Existing ordinal","Number appearance");
  await dialog.getByRole("button",{name:"Use for new lists",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  const opted=(await call("LoadWorkspace",id)).design as Doc;
  expect(opted.schema).toBe(15);
  expect(opted.listStyleDefaults).toEqual({bullets:"bullet-appearance",numbers:"number-appearance"});
  await page.reload();

  const add=async(command:string)=>{
    await page.getByRole("tab",{name:"Elements",exact:true}).click();
    await page.locator(`[data-command="${command}"]`).click();
  };
  await add("insert-list");
  const freshBullets=canvas.locator('ul.list:not([id])').filter({hasText:"First point"});
  await expect(freshBullets).toHaveClass(/studiora-marker-arrow/);
  await page.keyboard.press("Control+k");
  const finder=page.getByRole("dialog",{name:"Find a command",exact:true});
  await finder.getByRole("searchbox").fill("Numbered list");
  await finder.getByRole("option",{name:/^Add Numbered list/}).click();
  const freshNumbers=canvas.locator('ol.list:not([id])').filter({hasText:"First point"});
  await expect(freshNumbers.locator("li").first()).toHaveCSS("list-style-type","upper-roman");
  await expect(canvas.locator("#original-bullets")).toHaveClass(/studiora-marker-square/);
  await expect(canvas.locator("#original-numbers")).toHaveAttribute("start","7");
  await expect(canvas.locator("#original-numbers li").first()).toHaveCSS("list-style-type","decimal");

  dialog=await choose("Existing bullet","Bullet appearance");
  await expect(dialog.getByText("Default for new lists of this kind.")).toBeVisible();
  await dialog.getByRole("button",{name:"Stop using as default",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await add("insert-list");
  await expect(freshBullets).toHaveCount(2);
  await expect(canvas.locator('ul.list.studiora-marker-arrow:not([id])')).toHaveCount(1);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  const after=(await call("LoadWorkspace",id)).design as Doc;
  expect(after.schema).toBe(15);
  expect(after.listStyleDefaults).toEqual({numbers:"number-appearance"});
});
