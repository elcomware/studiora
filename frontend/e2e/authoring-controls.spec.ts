import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";
import type { AxeResults } from "axe-core";
import { createProject } from "./fixtures/create-project";
import { withDesigns, withTools } from "./fixtures/designs";
import { clickRibbonCommand } from "./fixtures/ribbon";

test.beforeEach(({ page }) => withTools(page));

test.use({ actionTimeout: 8_000 });

type Node = { type: string; props?: Record<string, string>; children?: Node[] };
type MenuItem = { label: string; page: string; items?: MenuItem[] };
type Page_ = { id: string; home?: boolean; title: string; nodes: Node[] };

const project = (page: Page) => new URL(page.url()).searchParams.get("studio");
const read = async (page: Page) => (await (await page.request.post("/call/1548551897", { data: [project(page)] })).json()).design;
const home = (design: { pages: Page_[] }) => design.pages.find(entry => entry.home)!;
const saved = (page: Page) => expect(page.getByText("All changes saved", { exact: true })).toBeVisible();

// Uploads one 600 × 400 test picture and replaces the home page.
async function startWith(page: Page, name: string, build: (src: string, design: { pages: Page_[]; tokens: { colors: { slug: string }[] } }) => Node[]) {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/");
  await createProject(page, name);
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="images"]').click();
  const png = await page.evaluate(() => {
    const picture = document.createElement("canvas");
    picture.width = 600; picture.height = 400;
    const ctx = picture.getContext("2d")!;
    ctx.fillStyle = "#3b6f8f"; ctx.fillRect(0, 0, 600, 400);
    ctx.fillStyle = "#e0b050"; ctx.fillRect(0, 0, 120, 120);
    return picture.toDataURL("image/png").split(",")[1]!;
  });
  const dialog = page.getByRole("dialog", { name: "Images and videos" });
  await dialog.getByLabel("Image or video files").setInputFiles({ name: "shore.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await dialog.getByRole("button", { name: "Insert shore.png" }).click();
  await saved(page);
  const design = await read(page);
  const src = JSON.stringify(home(design)).match(/"src":"([^"]*shore[^"]*)"/)![1]!;
  home(design).nodes = build(src, design);
  expect((await (await page.request.post("/call/2022586983", { data: [project(page), design] })).json()).saved).toBe(true);
  await page.reload();
  return page.frameLocator("iframe.canvas:not(.template-preview-frame)");
}

const box = (locator: ReturnType<Page["locator"]>) => locator.evaluate(element => {
  const r = element.getBoundingClientRect();
  return { left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});

test("a photo is resized, cropped and reshaped on the canvas, one screen size at a time", async ({ page }) => {
  const canvas = await startWith(page, "Photo framing", src => [
    { type: "group", props: { layout: "stack" }, children: [
      { type: "image", props: { src, alt: "Shore", width: "240px" } },
      { type: "paragraph", props: { text: "Text after the photo." } },
    ] },
  ]);
  const photo = canvas.getByRole("img", { name: "Shore" });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await photo.click();
  const grip = (name: string) => page.getByRole("button", { name: `Resize photo: ${name}`, exact: true });
  const drag = async (name: string, dx: number, dy: number) => {
    await expect(grip(name)).toBeVisible();
    const spot = (await grip(name).boundingBox())!;
    const x = spot.x + spot.width / 2, y = spot.y + spot.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 4 });
  };
  await expect(grip("Right edge")).toBeVisible();
  await expect(grip("Left edge")).toHaveCount(0);
  await page.evaluate(axe.source);
  expect(await page.locator(".canvas-surface").evaluate(async element => {
    const runtime = (window as typeof window & { axe: { run: (element: Element) => Promise<AxeResults> } }).axe;
    return (await runtime.run(element)).violations.map(violation => violation.id);
  })).toEqual([]);

  const first = await box(photo);
  expect(first).toMatchObject({ width: 240, height: 160 });
  await drag("Right edge", 60, 0);
  await expect.poll(async () => (await box(photo)).width).toBeGreaterThan(270);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(() => box(photo)).toEqual(first);

  await drag("Bottom right corner", 60, 0);
  await page.mouse.up();
  await saved(page);
  const larger = await box(photo);
  expect(larger.width).toBeGreaterThan(270);
  expect(Math.abs(larger.width / larger.height - 1.5)).toBeLessThan(0.02);
  await expect(inspector.locator('[id="st-boxWidth@desktop"]')).toHaveValue(`${larger.width}px`);

  await drag("Bottom edge", 0, -60);
  await page.mouse.up();
  await saved(page);
  const cropped = await box(photo);
  expect(cropped.width).toBe(larger.width);
  expect(cropped.height).toBeLessThan(larger.height - 30);
  await expect(photo).toHaveCSS("object-fit", "cover");
  await expect(inspector.locator('[id="st-imageFit@desktop"]')).toHaveValue("cover");

  await grip("Right edge").press("Shift+ArrowLeft");
  await expect.poll(async () => (await box(photo)).width).toBe(larger.width - 12);
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect.poll(async () => (await box(photo)).width).toBe(larger.width);

  // The phone keeps the original size, and takes a shape of its own.
  await page.getByRole("group", { name: "Canvas width" }).getByRole("button", { name: "Mobile", exact: true }).click();
  await expect.poll(async () => (await box(photo)).overflow).toBe(0);
  await photo.click();
  await inspector.locator('[data-breakpoint="mobile"]').click();
  await inspector.getByRole("group", { name: "Shape", exact: true }).getByRole("button", { name: "Square (1:1)", exact: true }).click();
  await inspector.getByRole("group", { name: "Part to keep in view", exact: true }).getByRole("button", { name: "Top left", exact: true }).click();
  await expect(photo).toHaveCSS("object-position", "0% 0%");
  await expect.poll(async () => { const r = await box(photo); return r.width - r.height; }).toBe(0);
  await saved(page);
  const props = home(await read(page)).nodes[0]!.children![0]!.props!;
  expect(props).toMatchObject({ boxWidth: "240px", "boxWidth@desktop": `${larger.width}px`, "boxHeight@desktop": `${cropped.height}px`,
    "imageFit@desktop": "cover", "imageRatio@mobile": "1:1", "imagePosition@mobile": "top left" });
  expect(props.width).toBeUndefined();
});

test("a colour can be see-through and a gradient takes a middle colour and any angle", async ({ page }) => {
  const canvas = await startWith(page, "Layered colours", () => [
    { type: "group", props: { layout: "stack", anchor: "panel", padding: "80px" }, children: [{ type: "heading", props: { text: "On colour" } }] },
  ]);
  const panel = canvas.locator("#panel");
  await panel.click({ position: { x: 10, y: 10 } });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  const open = async (id: string, name: string) => {
    if (!await inspector.locator(id).isVisible()) await inspector.locator("summary").filter({ hasText: name }).click();
  };
  await open("#st-background", "Background");
  await inspector.getByRole("button", { name: /^Background: / }).click();
  await inspector.getByRole("textbox", { name: "Hex code" }).fill("#336699");
  await inspector.getByRole("spinbutton", { name: "Opacity (%)" }).fill("140");
  await expect(inspector.getByRole("button", { name: "Apply colour" })).toBeDisabled();
  await inspector.getByRole("spinbutton", { name: "Opacity (%)" }).fill("40");
  await expect(inspector.getByRole("slider", { name: "Opacity slider" })).toHaveValue("40");
  await inspector.getByRole("button", { name: "Apply colour" }).click();
  await expect(panel).toHaveCSS("background-color", "rgba(51, 102, 153, 0.4)");

  await open("#st-gradientFrom", "Gradient and texture");
  await inspector.getByRole("button", { name: "Add a gradient", exact: true }).click();
  const colour = async (key: string, label: string, hex: string) => {
    await inspector.locator(`#st-${key}`).click();
    await expect(inspector.locator(`#st-${key}`)).toHaveAccessibleName(new RegExp(`^${label}: `));
    await inspector.getByRole("textbox", { name: "Hex code" }).fill(hex);
    await inspector.getByRole("button", { name: "Apply colour" }).click();
    await expect(inspector.locator(`#st-${key}`)).toHaveAttribute("value", `custom-${hex.slice(1)}`);
  };
  await colour("gradientFrom", "Gradient from", "#102030");
  await inspector.getByRole("button", { name: "Add a middle colour", exact: true }).click();
  await colour("gradientVia", "Gradient middle colour", "#405060");
  await inspector.locator("#st-gradientViaStop").fill("30");
  await inspector.getByRole("slider", { name: "Last colour", exact: true }).focus();
  await colour("gradientTo", "Gradient to", "#708090");
  await inspector.locator("#st-gradientAngle").fill("20");
  await expect(panel).toHaveCSS("background-image", "linear-gradient(20deg, rgb(16, 32, 48), rgb(64, 80, 96) 30%, rgb(112, 128, 144))");
  // The bar moves a colour by key and by dragging, and never past the next one.
  const middle = inspector.getByRole("slider", { name: "Middle colour", exact: true });
  await expect(middle).toHaveAttribute("aria-valuenow", "30");
  await middle.press("Shift+ArrowRight");
  await expect(panel).toHaveCSS("background-image", /rgb\(64, 80, 96\) 40%/);
  const grip = (await middle.boundingBox())!, bar = (await inspector.getByRole("group", { name: "Colours of the gradient" }).boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 8);
  await page.mouse.down();
  await page.mouse.move(bar.x + bar.width * .7, grip.y + 8, { steps: 4 });
  await page.mouse.move(bar.x + bar.width + 60, grip.y + 8, { steps: 4 });
  await page.mouse.up();
  await expect(middle).toHaveAttribute("aria-valuenow", "100");
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(middle).toHaveAttribute("aria-valuenow", "40");
  await inspector.getByRole("button", { name: "Round", exact: true }).click();
  await expect(panel).toHaveCSS("background-image", /^radial-gradient\(circle/);
  await expect(inspector.locator("#st-gradientAngle")).toHaveCount(0);
  await saved(page);
  const design = await read(page);
  expect(design.schema).toBe(28);
  expect(design.tokens.colors.some((entry: { value: string }) => entry.value === "#33669966")).toBe(true);
});

test("a menu marks the current page and its open submenu", async ({ page }) => {
  const canvas = await startWith(page, "Active menu", (_, design) => {
    const other = design.pages.find(entry => !entry.home)!.id, front = home(design).id;
    (design as unknown as { menus: { id: string; name: string; items: MenuItem[] }[] }).menus.push({ id: "tree", name: "Tree", items: [
      { label: "More", page: other, items: [{ label: "Reach us", page: other }] },
      { label: "Group", page: other, items: [{ label: "Back to start", page: front }] },
    ] });
    return [{ type: "menu", props: { menu: "tree", overlay: "never", anchor: "tree" } }];
  });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: /^Menu/ }).first().click();
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  await inspector.getByLabel("Mark the active item").selectOption("line");
  await inspector.getByRole("button", { name: /^Active item colour: / }).click();
  await inspector.getByRole("textbox", { name: "Hex code" }).fill("#b3261e");
  await inspector.getByRole("button", { name: "Apply colour" }).click();
  await saved(page);
  // The link carries the line; its words are a writable text of their own.
  const item = (name: string) => canvas.locator("#tree .menu-bar").getByText(name, { exact: true }).locator("xpath=ancestor::a[1]");
  await expect(item("Group")).toHaveCSS("text-decoration-line", "underline");
  await expect(item("Group")).toHaveCSS("text-decoration-color", "rgb(179, 38, 30)");
  await expect(item("More")).toHaveCSS("text-decoration-line", "none");
});

test("a Mega panel gets a heading, named groups and descriptions in the menu dialog", async ({ page }) => {
  const canvas = await startWith(page, "Mega panel", (_, design) => {
    const [front, other, extra] = [home(design).id, ...design.pages.filter(entry => !entry.home).map(entry => entry.id)];
    (design as unknown as { menus: { id: string; name: string; items: MenuItem[] }[] }).menus.unshift({ id: "tree", name: "Tree", items: [
      { label: "Work", page: other!, items: [{ label: "Wells", page: other! }, { label: "Team", page: other! }] }, { label: "Other", page: other! },
    ] });
    expect(extra).toBeTruthy();
    expect(front).toBeTruthy();
    return [{ type: "menu", props: { menu: "tree", submenu: "mega", overlay: "never", anchor: "tree", activeStyle: "line" } }];
  });
  await page.getByRole("tab", { name: "Menu", exact: true }).click();
  await page.locator('[data-command="menu-editor"]').click();
  const dialog = page.getByRole("dialog", { name: "Menu items" });
  await dialog.locator("#menu-pick").selectOption("tree");
  await dialog.locator("summary", { hasText: "Mega panel" }).click();
  await dialog.getByLabel("Heading", { exact: true }).fill("Our work");
  await dialog.getByLabel("Introduction", { exact: true }).fill("Clean water for every village.");
  await dialog.getByLabel("Overview link", { exact: true }).fill("See all work");
  await dialog.getByRole("button", { name: "Expand Work" }).click();
  await dialog.locator('[data-menu-row="0.0"]').click();
  await dialog.getByLabel("Description", { exact: true }).fill("Testing and repair");
  await dialog.getByLabel("Start a group named", { exact: true }).fill("Programmes");
  await dialog.locator('[data-menu-row="0.1"]').click();
  await dialog.getByLabel("Start a group named", { exact: true }).fill("About");
  await page.evaluate(axe.source);
  expect(await dialog.evaluate(async element => {
    const runtime = (window as typeof window & { axe: { run: (element: Element) => Promise<AxeResults> } }).axe;
    return (await runtime.run(element)).violations.map(violation => violation.id);
  })).toEqual([]);
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();

  const panel = canvas.locator("#tree .studiora-mega-panel").first();
  await canvas.locator("#tree").getByText("Work", { exact: true }).hover();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("link", { name: "See all work" })).toBeVisible();
  // The open item's line stays clear of the panel below it.
  expect(await canvas.locator("#tree .has-studiora-mega").evaluate(item =>
    item.querySelector(".studiora-mega-panel")!.getBoundingClientRect().top - item.querySelector("a")!.getBoundingClientRect().bottom)).toBeGreaterThan(5);
  const at = (locator: ReturnType<typeof panel.locator>) => locator.evaluate(element => { const r = element.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; });
  const [intro, programmes, about] = [await at(panel.locator(".studiora-mega-intro")), await at(panel.locator(".studiora-mega-group").first()), await at(panel.locator(".studiora-mega-group").last())];
  expect(intro![0]! < programmes![0]! && programmes![0]! < about![0]!).toBe(true);
  expect(intro![1]).toBe(about![1]);
});

test("slideshow counter, gallery columns and a button's section reach the published page", async ({ page, browser, baseURL }) => {
  await withDesigns(page);
  const canvas = await startWith(page, "Published controls", (src, design) => {
    design.pages.push({ ...home(design), id: "visit", home: false, title: "Visit", ...{ slug: "visit" },
      nodes: [{ type: "group", props: { layout: "stack", anchor: "fees" }, children: [{ type: "heading", props: { text: "Fees" } }] }] } as Page_);
    return [
      { type: "slideshow", children: ["One", "Two", "Three"].map(text => ({ type: "slide", props: { minHeight: "300px" }, children: [{ type: "heading", props: { text } }] })) },
      { type: "button", props: { text: "See the fees", page: "visit" } },
      { type: "image", props: { src, alt: "Shore" } },
    ];
  });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const show = canvas.locator(".studiora-slideshow");
  await canvas.getByText("See the fees", { exact: true }).click();
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await inspector.getByRole("combobox", { name: "Open at section", exact: true }).selectOption("fees");
  await expect(inspector.locator("#f-page")).toHaveValue("visit");

  await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: /^Slideshow/ }).first().click();
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  await inspector.getByLabel("Slide indicators").selectOption("fraction");
  await inspector.getByLabel("Indicator position").selectOption("below");
  await inspector.getByLabel("After the last slide").selectOption("false");
  await inspector.getByLabel("Arrow background").selectOption("none");
  await inspector.getByRole("button", { name: /^Arrow colour: / }).click();
  await inspector.getByRole("textbox", { name: "Hex code" }).fill("#b3261e");
  await inspector.getByRole("button", { name: "Apply colour" }).click();
  await expect(show.locator(".slideshow-arrow").first()).toHaveCSS("color", "rgb(179, 38, 30)");
  await expect(show).toHaveClass(/indicators-fraction.*arrows-clear.*no-loop/);
  await expect(show).toContainText("1 / 3");

  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  await dialog.getByRole("combobox", { name: "Category", exact: true }).selectOption("gallery");
  await dialog.getByRole("checkbox", { name: "shore.png", exact: true }).check();
  await dialog.getByRole("combobox", { name: "Most photos in a row", exact: true }).selectOption("4");
  await expect(dialog.frameLocator("iframe.template-preview-frame").locator(".gallery-track")).toHaveAttribute("style", /--gallery-columns:4/);
  await dialog.getByRole("button", { name: "Insert section", exact: true }).click();
  await saved(page);
  // The section's sample words are reviewed here, so the site can be exported.
  const design = await read(page);
  const review = (node: Node) => { delete node.props?.sectionSample; node.children?.forEach(review); };
  home(design).nodes.forEach(review);
  expect((await (await page.request.post("/call/2022586983", { data: [project(page), design] })).json()).saved).toBe(true);
  await page.reload();
  await expect(canvas.locator(".gallery-track")).toBeVisible();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exported = page.getByRole("dialog", { name: "Export as…", exact: true });
  await exported.getByRole("radio", { name: /^Static HTML/ }).check();
  await exported.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exported.locator("code", { hasText: "published-controls-html-site-0.1.0.zip" })).toBeVisible();
  const guest = await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 } });
  try {
    const visitor = await guest.newPage();
    await visitor.goto("/__e2e__/published-controls/");
    await expect(visitor.getByRole("link", { name: "See the fees" })).toHaveAttribute("href", /visit\/(index\.html)?#fees$/);
    await expect(visitor.locator(".gallery-track")).toHaveAttribute("style", /--gallery-columns:4/);
    const slides = visitor.locator(".studiora-slideshow");
    const previous = slides.locator(".slideshow-arrow").first(), next = slides.locator(".slideshow-arrow").last();
    await expect(slides).toContainText("1 / 3");
    await expect(next).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(next).toHaveCSS("color", "rgb(179, 38, 30)");
    await expect(previous).toHaveAttribute("aria-disabled", "true");
    await next.click();
    await expect(slides).toContainText("2 / 3");
    await expect(previous).not.toHaveAttribute("aria-disabled", "true");
    await next.click();
    await expect(slides).toContainText("3 / 3");
    await expect(next).toHaveAttribute("aria-disabled", "true");
  } finally { await guest.close(); }
});

test("arranges, hides and copies a look from the canvas, and shows the header's structure", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Everyday Editing");
  const frame = page.locator("iframe.canvas").contentFrame();
  const heading = frame.locator("h1[data-studiora]").first();
  const menu = page.getByRole("menu", { name: "Element actions" });
  const pick = async (target: typeof heading, id: string) => {
    await target.click({ button: "right" });
    await menu.locator(`[data-context="${id}"]`).click();
    await expect(menu).toHaveCount(0);
  };

  // Text link style, with the arrow a click away.
  const button = frame.locator("a.button[data-studiora]").first();
  await button.click();
  await page.getByRole("tab", { name: "Appearance", exact: true }).click();
  await page.locator("#f-style").selectOption({ label: "Text link" });
  await expect(button).toHaveCSS("text-decoration-line", "underline");
  await expect(button).toHaveCSS("border-top-width", "0px");

  // Its look moves to a copy; words and links stay.
  await pick(button, "duplicate");
  await expect(frame.locator("a.button.is-text")).toHaveCount(2);
  await page.locator("#f-style").selectOption({ label: "Outline" });
  await expect(frame.locator("a.button.is-outline")).toHaveCount(1);
  await pick(frame.locator("a.button.is-text").first(), "copy");
  await pick(frame.locator("a.button.is-outline").first(), "paste-look");
  await expect(frame.locator("a.button.is-text")).toHaveCount(2);

  // Hiding is one switch per screen size.
  await heading.click();
  await page.getByRole("tab", { name: "Layout", exact: true }).click();
  await page.locator("summary", { hasText: "Visibility" }).click();
  const show = page.getByRole("group", { name: "Show on" });
  await show.getByLabel("Tablet").uncheck();
  await expect(show.getByLabel("Desktop")).toBeChecked();
  await expect(show.getByLabel("Mobile")).toBeChecked();
  await expect(show.getByLabel("Tablet")).not.toBeChecked();

  // The Structure panel follows the header.
  const structure = page.locator("#studio-outline-structure-panel");
  await structure.getByRole("button", { name: "Header", exact: true }).click();
  await expect(structure.getByRole("heading")).toHaveText("Structure: Header");
  await structure.getByRole("button", { name: "Page", exact: true }).click();
  await expect(structure.getByRole("heading")).toHaveText("Structure: Home");
  await expect(page.getByText("All changes saved")).toBeVisible();
});

test("content hidden on this screen leaves the canvas as visitors see it until it is selected", async ({ page }) => {
  const canvas = await startWith(page, "Hidden here", () => [{ type: "group", props: { layout: "row" }, children: [
    { type: "paragraph", props: { text: "Phone only", "hidden@desktop": "true" } }, { type: "paragraph", props: { text: "Everywhere" } },
  ] }]);
  const phone = canvas.getByText("Phone only"), other = canvas.getByText("Everywhere");
  await expect(other).toBeVisible();
  await expect(phone).toBeHidden();
  const start = (await other.boundingBox())!.x;
  const structure = page.locator("#studio-outline-structure-panel");
  await other.click();
  await structure.getByRole("button", { name: /Phone only/ }).first().click();
  await expect(phone).toBeVisible();
  await expect(phone).toHaveCSS("opacity", "0.35");
  await other.click();
  await expect(phone).toBeHidden();
  expect((await other.boundingBox())!.x).toBeCloseTo(start, 0);
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile" }).click();
  await expect(phone).toBeVisible();
  await expect(phone).toHaveCSS("opacity", "1");
});

test("a value that cannot be stored stays in its field, so saving goes on", async ({ page }) => {
  const canvas = await startWith(page, "Refused value", (_, design) => {
    const [from, to] = design.tokens.colors.map(colour => colour.slug);
    return [{ type: "group", props: { anchor: "panel", gradientFrom: from!, gradientTo: to! }, children: [{ type: "paragraph", props: { text: "Panel" } }] }];
  });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: /^Group/ }).first().click();
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  const angle = inspector.locator("#st-gradientAngle");
  if (!await angle.isVisible()) await inspector.locator("summary").filter({ hasText: "Gradient and texture" }).click();
  await angle.fill("90deg");
  await expect(canvas.locator("#panel")).toHaveCSS("background-image", /^linear-gradient\(90deg/);
  await angle.fill("400");
  await expect(angle).toHaveAttribute("aria-invalid", "true");
  await expect(inspector.getByText("Type whole degrees from 0 to 359.")).toBeVisible();
  await angle.press("Tab");
  await expect(angle).toHaveValue("90");
  await saved(page);
});
