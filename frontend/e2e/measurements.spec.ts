import { expect, test, type Locator } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("shows actual canvas measurements and edits dimensions by typing or nudging", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Measured Canvas");

  const iframe = page.locator("iframe.canvas");
  const heading = iframe.contentFrame().getByRole("heading", { name: "What we do" });
  await heading.click();
  const inspector = page.locator(".inspector");
  const size = inspector.locator("[data-canvas-size]");
  const dims = () => heading.evaluate((el: HTMLElement) => `${el.offsetWidth} × ${el.offsetHeight} px`);
  await expect(size).toHaveText(await dims());
  await iframe.evaluate((frame: HTMLIFrameElement) => Object.assign(frame, { beforeSizing: frame.contentDocument }));

  await inspector.getByRole("tab", { name: "Layout" }).click();
  const width = inspector.locator("#st-boxWidth");
  await width.fill("240");
  await expect(heading).toHaveCSS("width", "240px");
  await width.press("Tab");
  await expect(width).toHaveValue("240px");
  await expect(heading).toHaveCSS("width", "240px");
  await width.press("ArrowUp");
  await expect(width).toHaveValue("241px");
  await expect(heading).toHaveCSS("width", "241px");
  await width.press("Shift+ArrowUp");
  await expect(heading).toHaveCSS("width", "251px");
  await width.press("Shift+ArrowDown");
  await width.press("ArrowDown");
  await expect(heading).toHaveCSS("width", "240px");

  // Dragging the label sideways is one change, taken back by one undo.
  const label = (await inspector.locator('label[for="st-boxWidth"]').boundingBox())!;
  await page.mouse.move(label.x + 4, label.y + label.height / 2);
  await page.mouse.down();
  await page.mouse.move(label.x + 24, label.y + label.height / 2, { steps: 5 });
  await page.mouse.move(label.x + 44, label.y + label.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(width).toHaveValue("250px");
  await expect(heading).toHaveCSS("width", "250px");
  await page.keyboard.press("Control+z");
  await expect(width).toHaveValue("240px");
  const unit = inspector.getByRole("combobox", { name: "Unit: Width", exact: true });
  await unit.selectOption("rem");
  await expect(width).toHaveValue("15rem");
  await expect(heading).toHaveCSS("width", "240px");
  await unit.selectOption("px");
  await expect(width).toHaveValue("240px");

  const height = inspector.locator("#st-boxHeight");
  await height.fill("5rem");
  await expect(heading).toHaveCSS("height", "80px");
  const desktop = await dims();
  await expect(size).toHaveText(desktop);
  const scale = await iframe.getAttribute("data-scale");
  await page.setViewportSize({ width: 1110, height: 840 });
  await expect(iframe).not.toHaveAttribute("data-scale", scale!);
  await expect(size).toHaveText(desktop);
  await page.getByRole("button", { name: "Tablet", exact: true }).filter({ has: page.locator("svg") }).click();
  await inspector.locator('[data-breakpoint="tablet"]').click();
  const tablet = inspector.locator('[id="st-boxWidth@tablet"]');
  await tablet.fill("265px");
  await tablet.press("ArrowUp");
  await expect(tablet).toHaveValue("266px");
  await expect(heading).toHaveCSS("width", "266px");
  await expect(size).toHaveText(await dims());
  await inspector.locator('[data-breakpoint="all"]').click();
  await expect(width).toHaveValue("240px");
  await page.getByRole("button", { name: "Desktop", exact: true }).filter({ has: page.locator("svg") }).click();
  // Tablet overrides cascade to desktop unless the Desktop value is explicit.
  await expect(heading).toHaveCSS("width", "266px");
  await inspector.locator('[data-breakpoint="desktop"]').click();
  await inspector.locator('[id="st-boxWidth@desktop"]').fill("240px");
  await expect(heading).toHaveCSS("width", "240px");
  const previews = page.locator(".device-tabs");
  await previews.getByRole("button", { name: "Mobile", exact: true }).click();
  const mobileScope = inspector.locator('[data-breakpoint="mobile"]');
  await expect(mobileScope).toHaveText("Mobile");
  await mobileScope.click();
  const mobile = inspector.locator('[id="st-boxWidth@mobile"]');
  await mobile.fill("180px");
  await expect(heading).toHaveCSS("width", "180px");
  await expect(size).toHaveText(await dims());
  await inspector.locator('[data-breakpoint="all"]').click();
  await expect(width).toHaveValue("240px");
  await previews.getByRole("button", { name: "Tablet", exact: true }).click();
  await expect(heading).toHaveCSS("width", "266px");
  await previews.getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(heading).toHaveCSS("width", "240px");
  await inspector.getByRole("tab", { name: "Appearance" }).click();
  await inspector.getByText("Rendered on the canvas", { exact: true }).click();
  await expect(inspector.getByText("Corner radius", { exact: true })).toBeVisible();
  await expect(inspector.getByText("Background", { exact: true }).last()).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await iframe.evaluate((frame: HTMLIFrameElement & { beforeSizing?: Document }) =>
    frame.beforeSizing === frame.contentDocument,
  )).toBe(true);

  await page.reload();
  await expect(heading).toHaveCSS("width", "240px");
  await expect(heading).toHaveCSS("height", "80px");
  await previews.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(heading).toHaveCSS("width", "180px");
});


test("keeps Inspector lens, disclosures and device while comparing different elements", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Compare inspector");

  const canvas = page.frameLocator("iframe.canvas");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const headings = canvas.getByRole("heading", { name: "What we do" });
  await headings.click();
  const tabs = inspector.getByRole("tablist", { name: "Element properties" });
  await expect(tabs.getByRole("tab")).toHaveText(["Content", "Layout", "Appearance", "Motion"]);
  await tabs.getByRole("tab", { name: "Content" }).focus();
  await page.keyboard.press("ArrowRight");
  const layout = tabs.getByRole("tab", { name: "Layout" });
  await expect(layout).toBeFocused();
  await expect(layout).toHaveAttribute("aria-selected", "true");
  await inspector.getByText("Size limits", { exact: true }).click();
  const maxWidth = inspector.getByRole("textbox", { name: "Max width", exact: true });
  await expect(maxWidth).toBeVisible();
  await inspector.locator('[data-breakpoint="mobile"]').click();
  await maxWidth.fill("250px");
  const otherHeading = canvas.getByRole("heading", { level: 1 }).first();
  await otherHeading.click();
  await expect(layout).toHaveAttribute("aria-selected", "true");
  await expect(inspector.locator('[data-breakpoint="mobile"]')).toHaveAttribute("aria-pressed", "true");
  await expect(maxWidth).toBeVisible();
  await expect(maxWidth).not.toHaveValue("250px");
  await headings.click();
  await expect(maxWidth).toHaveValue("250px");

  await layout.focus();
  await page.keyboard.press("End");
  await expect(tabs.getByRole("tab", { name: "Motion" })).toBeFocused();
  await expect(inspector.getByLabel("Entrance", { exact: true })).toBeVisible();
  await expect(maxWidth).toBeHidden();

  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Container", exact: true }).click();
  await page.locator('[data-command="container-add"]').click();
  await page.getByRole("dialog", { name: "Add container" }).getByRole("button", { name: "Add stacked group" }).click();
  await expect(inspector.locator(".inspector-selection-detail")).toContainText(/group/i);
  await expect(tabs.getByRole("tab", { name: "Motion" })).toHaveAttribute("aria-selected", "true");
});

test("aligns a row or selected mixed siblings independently at each size without reloading", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Align mixed content");
  const frame = page.locator("iframe.canvas");
  const canvas = frame.contentFrame();
  const group = canvas.locator('[data-studiora="template:front-page/1"]');
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await group.click({ position: { x: 10, y: 10 } });
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.locator("#f-layout").selectOption("row");
  await expect(group).toHaveCSS("display", "flex");
  await frame.evaluate((f: HTMLIFrameElement) => Object.assign(f, { beforeAlign: f.contentDocument }));
  const vertical = inspector.getByRole("group", { name: "Align items vertically", exact: true });
  await vertical.getByRole("button", { name: "Top", exact: true }).click();
  await expect(group).toHaveCSS("align-items", /^(?:flex|flow)-start$/);
  const distribute = inspector.getByRole("group", { name: "Distribute across row", exact: true });
  await distribute.getByRole("button", { name: "Space between" }).click();
  await expect(group).toHaveCSS("justify-content", "space-between");
  let releaseSave!: () => void;
  const heldSave = new Promise<void>((resolve) => { releaseSave = resolve; });
  await page.route("**/call/2022586983", async (route) => {
    await heldSave;
    await route.continue();
  }, { times: 1 });
  await distribute.getByRole("button", { name: "Centre", exact: true }).click();
  await expect(group).toHaveCSS("justify-content", "center");
  await inspector.locator(".box-alignment-subset > summary").click();
  const headingPick = inspector.getByRole("checkbox", { name: /heading/i });
  try {
    await headingPick.check();
    await expect(headingPick).toBeChecked();
  } finally {
    releaseSave();
  }
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(headingPick).toBeChecked();
  await inspector.getByRole("checkbox", { name: /button/i }).check();
  await inspector.getByLabel("Item alignment", { exact: true }).selectOption("end");
  await inspector.getByRole("button", { name: "Apply to 2 selected" }).click();
  const heading = group.getByRole("heading", { level: 1 });
  const buttonWrapper = group.locator(":scope > .buttons");
  await expect(heading).toHaveCSS("align-self", /^(?:flex|flow)-end$/);
  await expect(buttonWrapper).toHaveCSS("align-self", /^(?:flex|flow)-end$/);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(heading).toHaveCSS("align-self", "auto");
  await expect(buttonWrapper).toHaveCSS("align-self", "auto");
  await expect(group).toHaveCSS("align-items", /^(?:flex|flow)-start$/);
  await group.getByRole("link", { name: "Get in touch" }).click();
  const item = inspector.getByRole("group", { name: "Item alignment", exact: true });
  await item.getByRole("button", { name: "Bottom", exact: true }).click();
  await expect(buttonWrapper).toHaveCSS("align-self", /^(?:flex|flow)-end$/);
  await expect(heading).toHaveCSS("align-self", "auto");
  await item.getByRole("button", { name: "Use default", exact: true }).click();
  await expect(buttonWrapper).toHaveCSS("align-self", "auto");
  await group.click({ position: { x: 10, y: 10 } });
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile", exact: true }).click();
  await inspector.locator('[data-breakpoint="mobile"]').click();
  await vertical.getByRole("button", { name: "Bottom", exact: true }).click();
  await expect(group).toHaveCSS("align-items", /^(?:flex|flow)-end$/);
  await page.locator(".device-tabs").getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(group).toHaveCSS("align-items", /^(?:flex|flow)-start$/);
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await frame.evaluate((f: HTMLIFrameElement & { beforeAlign?: Document }) => f.beforeAlign === f.contentDocument)).toBe(true);
});

test("offers styling appropriate to the selected kind", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Inspector capabilities");
  const frame = page.frameLocator("iframe.canvas");
  await frame.getByRole("heading", { name: "What we do" }).click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const appearance = inspector.getByRole("tab", { name: "Appearance", exact: true });
  await appearance.click();
  await expect(inspector.locator("#st-fontSize")).toHaveCount(1);
  await expect(inspector.locator("#st-backgroundImage")).toHaveCount(0);
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-image"]').click();
  const imagePicker = page.getByRole("dialog", { name: "Add image" });
  await imagePicker.getByRole("combobox", { name: "Image source" }).selectOption("__url");
  await imagePicker.getByRole("textbox", { name: "Image web address" }).fill("https://example.com/example.png");
  await imagePicker.getByRole("button", { name: "Insert image", exact: true }).click();
  await expect(inspector.getByRole("heading", { name: "Image", exact: true })).toBeVisible();
  await appearance.click();
  await expect(inspector.locator("#st-fontSize")).toHaveCount(0);
  await expect(inspector.locator("#st-borderRadius")).toHaveCount(1);
});

test("marks a changed setting, shows where it comes from and resets it", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Changed marks");
  await page.locator("iframe.canvas").contentFrame().getByRole("heading", { name: "What we do" }).click();
  const inspector = page.locator(".inspector");
  await inspector.getByRole("tab", { name: "Layout" }).click();
  const marks = inspector.getByRole("button", { name: /^Width: / });
  await expect(marks).toHaveCount(0);
  await inspector.locator("#st-boxWidth").fill("240px");
  await expect(inspector.getByRole("button", { name: "Width: Changed here", exact: true })).toBeVisible();
  await inspector.locator('[data-breakpoint="desktop"]').click();
  await expect(marks).toHaveAccessibleName("Width: Comes from All screens");
  await inspector.locator('[id="st-boxWidth@desktop"]').fill("300px");
  await expect(marks).toHaveAccessibleName("Width: Changed here");
  await marks.press("Enter");
  const origin = inspector.getByRole("group", { name: "Where this comes from" });
  await expect(origin.locator(".value-origin-row")).toHaveText([/All screens240px/, /Desktop300px/]);
  await marks.press("Escape");
  await expect(origin).toHaveCount(0);
  await expect(marks).toBeFocused();
  await marks.press("Enter");
  await origin.getByRole("button", { name: "Reset: Desktop", exact: true }).press("Enter");
  await expect(inspector.locator('[id="st-boxWidth@desktop"]')).toHaveValue("");
  await expect(inspector.locator('[id="st-boxWidth@desktop"]')).toBeFocused();
  await expect(marks).toHaveAccessibleName("Width: Comes from All screens");

  // The panel stays inside the inspector from the second column too.
  await inspector.locator('[id="st-boxHeight@desktop"]').fill("90px");
  await inspector.getByRole("button", { name: "Height: Changed here", exact: true }).click();
  const [panel, body] = await Promise.all([origin.boundingBox(), inspector.boundingBox()]);
  expect(panel!.x).toBeGreaterThanOrEqual(body!.x);
  expect(panel!.x + panel!.width).toBeLessThanOrEqual(body!.x + body!.width);
  await origin.getByRole("button", { name: "Reset: Desktop", exact: true }).click();

  // A whole section goes back at once, for the chosen screen size only.
  await inspector.locator('[data-breakpoint="all"]').click();
  await inspector.locator("#st-boxHeight").fill("90px");
  await inspector.getByRole("button", { name: "Reset this section: Dimensions", exact: true }).click();
  await expect(inspector.locator("#st-boxWidth")).toHaveValue("");
  await expect(inspector.locator("#st-boxHeight")).toHaveValue("");
  await expect(marks).toHaveCount(0);
  await expect(inspector.locator("summary").filter({ hasText: "Dimensions" })).toBeFocused();
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(inspector.locator("#st-boxWidth")).toHaveValue("240px");
  await expect(inspector.locator("#st-boxHeight")).toHaveValue("90px");
});

test("sets independent axes and edges on a button without reloading or changing desktop from Mobile", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Directional spacing");
  const frame = page.locator("iframe.canvas");
  const button = frame.contentFrame().getByRole("link", { name: "Get in touch", exact: true });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await button.click();
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  const appearance = inspector.getByRole("tab", { name: "Appearance", exact: true });
  expect(await appearance.evaluate(el => getComputedStyle(el).whiteSpace)).toBe("nowrap");
  await frame.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforeSpacing: el.contentDocument }));
  const spacing = inspector.locator("details").filter({ has: page.locator("summary").getByText("Spacing", { exact: true }) });
  if (await spacing.getAttribute("open") === null) await spacing.locator("summary").click();
  await spacing.getByRole("button", { name: "Opposite sides", exact: true }).click();
  await spacing.getByRole("textbox", { name: "Padding right", exact: true }).fill("24");
  await spacing.getByRole("textbox", { name: "Padding top", exact: true }).fill("10");
  await expect(spacing.getByRole("textbox", { name: "Padding left", exact: true })).toHaveValue("24px");
  await expect(spacing.getByRole("textbox", { name: "Padding bottom", exact: true })).toHaveValue("10px");
  await expect(button).toHaveCSS("padding-right", "24px");
  await expect(button).toHaveCSS("padding-top", "10px");
  await spacing.getByRole("button", { name: "Each side", exact: true }).click();
  await spacing.getByRole("textbox", { name: "Padding left", exact: true }).fill("30");
  await spacing.getByRole("textbox", { name: "Margin left", exact: true }).fill("17");
  await expect(button).toHaveCSS("padding-left", "30px");
  await expect(button).toHaveCSS("padding-right", "24px");
  await expect(frame.contentFrame().locator(".buttons").filter({ has: button })).toHaveCSS("margin-left", "17px");

  const device = page.locator(".device-tabs");
  await device.getByRole("button", { name: "Mobile", exact: true }).click();
  await inspector.locator('[data-breakpoint="mobile"]').click();
  await expect(spacing.getByRole("textbox", { name: "Padding left", exact: true })).toHaveAttribute("placeholder", "30px");
  await spacing.getByRole("textbox", { name: "Padding left", exact: true }).fill("12");
  await expect(button).toHaveCSS("padding-left", "12px");
  await expect(button).toHaveCSS("padding-right", "24px");
  await device.getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(button).toHaveCSS("padding-left", "30px");
  await inspector.locator('[data-breakpoint="all"]').click();
  const horizontal = spacing.getByRole("textbox", { name: "Padding right", exact: true });
  await horizontal.fill("28");
  await horizontal.press("Tab");
  await expect(button).toHaveCSS("padding-right", "28px");
  await expect(button).toHaveCSS("padding-left", "30px");
  await device.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(button).toHaveCSS("padding-left", "12px");
  await expect(button).toHaveCSS("padding-right", "28px");
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(button).toHaveCSS("padding-right", "24px");
  await expect(button).toHaveCSS("padding-left", "12px");
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await frame.evaluate((el: HTMLIFrameElement & { beforeSpacing?: Document }) => el.beforeSpacing === el.contentDocument)).toBe(true);
});

test("keeps localized scope names and two-digit counts together in a narrow inspector", async ({ page }) => {
  const keys = ["boxWidth", "boxHeight", "minWidth", "minHeight", "maxWidth", "maxHeight", "letterSpacing", "borderWidth", "padding", "margin"];
  await page.route("**/call/1548551897", async route => {
    const response = await route.fetch();
    const model = await response.json();
    const props = Object.fromEntries(keys.flatMap(key => [[key, "2px"], [key + "@mobile", "3px"]]));
    function seed(node: Record<string, any>): boolean {
      if (node.type === "heading" && node.props?.text === "What we do") {
        Object.assign(node.props, props);
        return true;
      }
      return ["pages", "templates", "parts", "nodes", "children"].some(key => node[key]?.some(seed));
    }
    expect(seed(model.design)).toBe(true);
    await route.fulfill({ response, json: model });
  });
  await page.goto("/");
  await createProject(page, "Scope Count Layout");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  await page.setViewportSize({ width: 920, height: 820 });
  const ruler = page.locator(".inspector");
  const node = page.locator("iframe.canvas").contentFrame().getByText("What we do", { exact: true });
  await node.evaluate(el => (el as HTMLElement).click());
  await ruler.locator('[data-inspector-tab="layout"]').click();
  const all = ruler.getByRole("button", { name: "Tous", exact: true });
  const mobile = ruler.getByRole("button", { name: "Mobile", exact: true });
  await expect(all).toHaveAccessibleDescription(/base.*10/);
  await expect(mobile).toHaveAccessibleDescription(/appareil.*10.*héritées/);
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await expect(mobile.locator("small")).toHaveText("10");
  await mobile.focus();
  await page.keyboard.press("Space");
  await expect(mobile).toHaveAttribute("aria-pressed", "true");
  const boxes = await ruler.locator(".style-scopes button").evaluateAll(buttons => buttons.map(button => {
    const r = button.getBoundingClientRect();
    const label = button.firstElementChild!.getBoundingClientRect();
    const badge = button.querySelector("small")?.getBoundingClientRect();
    return { top: r.top, right: r.right, labelRight: label.right, badgeRight: badge?.right ?? r.right,
      labelHeight: label.height, badgeHeight: badge?.height ?? 0 };
  }));
  // All four sizes share one row, and no name or count is cut or wrapped.
  expect(new Set(boxes.map(b => b.top)).size).toBe(1);
  expect(boxes.every(b => b.labelRight <= b.right && b.badgeRight <= b.right && b.labelHeight < 20 && b.badgeHeight < 20)).toBe(true);
});

test("centres just one native columns item and resets it without altering its siblings", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Native column alignment");
  const canvas = page.frameLocator("iframe.canvas");
  const row = canvas.locator(".content > .columns").filter({ hasText: "What we do" });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await row.evaluate(el => (el as HTMLElement).click());
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByRole("radio", { name: "Wide centre", exact: true }).click();
  const children = row.locator(":scope > .column");
  await expect(children).toHaveCount(3);
  await inspector.getByRole("group", { name: "Align items vertically", exact: true })
    .getByRole("button", { name: "Top", exact: true }).click();
  await expect(row).toHaveCSS("align-items", /^(?:flex|flow)-start$/);
  const short = children.nth(2);
  await short.evaluate(el => (el as HTMLElement).click());
  const item = inspector.getByRole("group", { name: "Item alignment", exact: true });
  const top = () => short.evaluate(el => el.getBoundingClientRect().top - el.parentElement!.getBoundingClientRect().top);
  expect(Math.abs(await top())).toBeLessThan(2);
  await item.getByRole("button", { name: "Middle", exact: true }).click();
  await expect(short).toHaveCSS("align-self", "center");
  await expect.poll(top).toBeGreaterThan(5);
  await expect(children.nth(0)).toHaveCSS("align-self", "auto");
  await expect(children.nth(1)).toHaveCSS("align-self", "auto");
  await item.getByRole("button", { name: "Use default", exact: true }).click();
  await expect(short).toHaveCSS("align-self", "auto");
  await expect.poll(() => top().then(Math.abs)).toBeLessThan(2);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(short).toHaveCSS("align-self", "center");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(short).toHaveCSS("align-self", "center");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const output = page.getByRole("dialog", { name: "Export as…", exact: true });
  await output.getByRole("radio", { name: /^Static HTML/ }).check();
  await output.getByRole("button", { name: "Export", exact: true }).click();
  await expect(output.locator("code", { hasText: "native-column-alignment-html-site-0.1.0.zip" })).toBeVisible();
  const visitor = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const exported = await visitor.newPage();
    await exported.setViewportSize({ width: 1280, height: 900 });
    await exported.goto("/__e2e__/native-column-alignment/");
    const published = exported.locator(".content > .columns > .column");
    await expect(published).toHaveCount(3);
    await expect(published.nth(2)).toHaveCSS("align-self", "center");
    await expect(published.nth(0)).toHaveCSS("align-self", "auto");
    await expect(published.nth(1)).toHaveCSS("align-self", "auto");
    await expect(exported.locator("[data-studiora]")).toHaveCount(0);
  } finally {
    await visitor.close();
  }
});

test("keeps an opted-in row side by side on phones without changing the default", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Phone row policy");
  const canvas = page.frameLocator("iframe.canvas");
  const row = canvas.locator(".content > .columns").filter({ hasText: "What we do" });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const chooseRow = async () => {
    await row.evaluate(el => (el as HTMLElement).click());
    await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  };
  await chooseRow();
  const mode = inspector.getByLabel("Phone layout", { exact: true });
  await inspector.getByRole("radio", { name: "Wide centre", exact: true }).click();
  const items = row.locator(":scope > .column");
  await expect(items).toHaveCount(3);
  const devices = page.locator(".device-tabs");
  await devices.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(row).toHaveCSS("flex-direction", "column");
  await expect(mode).toHaveValue("");
  await inspector.getByLabel("Separators between columns").check();
  await mode.selectOption("keep");
  await expect(row).toHaveCSS("flex-direction", "row");
  await expect(items.nth(1)).toHaveCSS("border-inline-start-width", "1px");
  await expect(items.nth(1)).toHaveCSS("border-block-start-width", "0px");
  await expect.poll(() => items.evaluateAll(els => new Set(els.map(el => el.getBoundingClientRect().top)).size)).toBe(1);
  await mode.selectOption("");
  await expect(row).toHaveCSS("flex-direction", "column");
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(row).toHaveCSS("flex-direction", "row");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await devices.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(row).toHaveCSS("flex-direction", "row");
  await chooseRow();
  await expect(mode).toHaveValue("keep");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const output = page.getByRole("dialog", { name: "Export as…", exact: true });
  await output.getByRole("radio", { name: /^Static HTML/ }).check();
  await output.getByRole("button", { name: "Export", exact: true }).click();
  await expect(output.locator("code", { hasText: "phone-row-policy-html-site-0.1.0.zip" })).toBeVisible();
  const visitor = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const exported = await visitor.newPage();
    await exported.setViewportSize({ width: 390, height: 820 });
    await exported.goto("/__e2e__/phone-row-policy/");
    const published = exported.locator(".content > .columns").filter({ hasText: "What we do" });
    await expect(published).toHaveCSS("flex-direction", "row");
    await expect(published.locator(":scope > .column").nth(1)).toHaveCSS("border-inline-start-width", "1px");
    expect(await exported.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expect(exported.locator("[data-studiora]")).toHaveCount(0);
  } finally {
    await visitor.close();
  }
});

test("lays an odd phone row in pairs without changing its desktop widths", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Phone pairs policy");
  const row = page.frameLocator("iframe.canvas").locator(".content > .columns").filter({ hasText: "What we do" });
  const children = row.locator(":scope > .column");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await row.evaluate(el => (el as HTMLElement).click());
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByRole("radio", { name: "Wide centre", exact: true }).click();
  await expect(children).toHaveCount(3);
  const measure = (items: Locator) => items.evaluateAll(els => els.map(el => {
    const rect = el.getBoundingClientRect();
    const css = getComputedStyle(el);
    return { x: rect.x, y: rect.y, width: rect.width, inline: css.borderInlineStartWidth, block: css.borderBlockStartWidth,
      content: el.textContent?.trim() };
  }));
  await inspector.getByLabel("Separators between columns").check();
  await expect(children.nth(1)).toHaveCSS("border-inline-start-width", "1px");
  const before = await measure(children);
  expect(before[1].width).toBeGreaterThan(before[0].width);
  const mode = inspector.getByLabel("Phone layout", { exact: true });
  await mode.selectOption({ label: "Two per row" });
  await expect(row).toHaveCSS("display", "flex");
  const devices = page.locator(".device-tabs");
  await devices.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(row).toHaveCSS("display", "grid");
  const pairs = await measure(children);
  expect(pairs.map(x => x.content)).toEqual(before.map(x => x.content));
  expect(pairs[0].y).toBe(pairs[1].y);
  expect(pairs[2].y).toBeGreaterThan(pairs[0].y);
  expect(pairs[2].x).toBe(pairs[0].x);
  expect(pairs.every(x => Math.abs(x.width - pairs[0].width) < .1)).toBe(true);
  expect(pairs.slice(1).map(x => [x.inline, x.block])).toEqual([["1px","0px"],["0px","1px"]]);
  await devices.getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(row).toHaveCSS("display", "flex");
  expect((await measure(children)).map(x => x.width)).toEqual(before.map(x => x.width));
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const output = page.getByRole("dialog", { name: "Export as…", exact: true });
  await output.getByRole("radio", { name: /^Static HTML/ }).check();
  await output.getByRole("button", { name: "Export", exact: true }).click();
  await expect(output.locator("code", { hasText: "phone-pairs-policy-html-site-0.1.0.zip" })).toBeVisible();
  const visitor = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const exported = await visitor.newPage();
    await exported.setViewportSize({ width: 390, height: 820 });
    await exported.goto("/__e2e__/phone-pairs-policy/");
    const published = exported.locator(".content > .columns").filter({ hasText: "What we do" });
    await expect(published).toHaveCSS("display", "grid");
    await exported.locator("html").evaluate(el => { (el as HTMLElement).dir = "rtl"; });
    const rtl = await measure(published.locator(":scope > .column"));
    expect(rtl[0].x).toBeGreaterThan(rtl[1].x);
    expect(rtl[0].x).toBe(rtl[2].x);
    expect(rtl.map(x => x.content)).toEqual(before.map(x => x.content));
    await expect(exported.locator("[data-studiora]")).toHaveCount(0);
  } finally {
    await visitor.close();
  }
});

test("makes a phone row scroll by keyboard without scrolling the whole page", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Phone scroll policy");
  const row = page.frameLocator("iframe.canvas").locator(".content > .columns").filter({ hasText: "What we do" });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await row.evaluate(el => (el as HTMLElement).click());
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByRole("radio", { name: "Wide centre", exact: true }).click();
  await inspector.getByLabel("Separators between columns").check();
  const mode = inspector.getByLabel("Phone layout", { exact: true });
  await mode.selectOption({ label: "Scroll horizontally" });
  await expect(row).not.toHaveCSS("overflow-x", "auto");
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(row).toHaveCSS("overflow-x", "auto");
  await expect(row.locator(":scope > .column").nth(1)).toHaveCSS("border-inline-start-width", "1px");
  await expect(row).not.toHaveAttribute("tabindex", "0");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const output = page.getByRole("dialog", { name: "Export as…", exact: true });
  await output.getByRole("radio", { name: /^Static HTML/ }).check();
  await output.getByRole("button", { name: "Export", exact: true }).click();
  await expect(output.locator("code", { hasText: "phone-scroll-policy-html-site-0.1.0.zip" })).toBeVisible();
  const visitor = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const exported = await visitor.newPage();
    await exported.setViewportSize({ width: 390, height: 820 });
    await exported.goto("/__e2e__/phone-scroll-policy/");
    const region = exported.getByRole("region", { name: "Scrollable columns", exact: true });
    await expect(region).toHaveAttribute("tabindex", "0");
    await region.focus();
    await expect(region).toBeFocused();
    await expect(region).toHaveCSS("outline-style", "solid");
    for (let i=0;i<4;i++) await exported.keyboard.press("ArrowRight");
    await expect.poll(() => region.evaluate(el => el.scrollLeft)).toBeGreaterThan(35);
    await exported.keyboard.press("Tab");
    await expect(region).not.toBeFocused();
    expect(await exported.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await exported.locator("html").evaluate(el => { (el as HTMLElement).dir = "rtl"; });
    await region.evaluate(el => { el.scrollLeft = 0; });
    await region.focus();
    for (let i=0;i<4;i++) await exported.keyboard.press("ArrowLeft");
    await expect.poll(() => region.evaluate(el => el.scrollLeft)).toBeLessThan(-35);
    expect(await exported.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await exported.setViewportSize({ width: 1180, height: 820 });
    const desktop = await region.evaluate(el => ({ overflow: el.scrollWidth - el.clientWidth, css: getComputedStyle(el).overflowX }));
    expect(desktop.overflow).toBeLessThanOrEqual(1);
    expect(desktop.css).not.toBe("auto");
  } finally {
    await visitor.close();
  }
});

test("distributes only the selected columns and keeps the other width", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Distribute column widths");
  const row = page.frameLocator("iframe.canvas").locator(".content > .columns").filter({ hasText: "What we do" });
  const cells = row.locator(":scope > .column");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await row.evaluate(el => (el as HTMLElement).click());
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByRole("radio", { name: "Wide centre", exact: true }).click();
  const read = (columns: Locator) => columns.evaluateAll(els =>
    els.map(el => (el as HTMLElement).style.getPropertyValue("--basis").trim()));
  await expect.poll(() => read(cells)).toEqual(["25%", "50%", "25%"]);
  const copy = await cells.allTextContents();
  await page.getByRole("tab", { name: "Container", exact: true }).click();
  await page.locator('[data-command="distribute-column-widths"]').click();
  const dialog = page.getByRole("dialog", { name: "Distribute column widths", exact: true });
  const apply = dialog.getByRole("button", { name: "Distribute", exact: true });
  await expect(apply).toBeDisabled();
  await dialog.getByRole("checkbox", { name: "Column 1, 25%" }).check();
  await expect(apply).toBeDisabled();
  await dialog.getByRole("checkbox", { name: "Column 2, 50%" }).check();
  await apply.click();
  await expect(dialog).not.toBeVisible();
  await expect.poll(() => read(cells)).toEqual(["37.5%", "37.5%", "25%"]);
  expect(await cells.allTextContents()).toEqual(copy);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect.poll(() => read(cells)).toEqual(["25%", "50%", "25%"]);
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect.poll(() => read(cells)).toEqual(["37.5%", "37.5%", "25%"]);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect.poll(() => read(cells)).toEqual(["37.5%", "37.5%", "25%"]);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const output = page.getByRole("dialog", { name: "Export as…", exact: true });
  await output.getByRole("radio", { name: /^Static HTML/ }).check();
  await output.getByRole("button", { name: "Export", exact: true }).click();
  await expect(output.locator("code", { hasText: "distribute-column-widths-html-site-0.1.0.zip" })).toBeVisible();
  const visitor = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const exported = await visitor.newPage();
    await exported.goto("/__e2e__/distribute-column-widths/");
    const actual = exported.locator(".content > .columns > .column");
    await expect.poll(() => read(actual)).toEqual(["37.5%", "37.5%", "25%"]);
    await expect(exported.locator("[data-studiora]")).toHaveCount(0);
  } finally {
    await visitor.close();
  }
});

test("copies an exact column width only when the row can fit it", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Copy column width");
  const row = page.frameLocator("iframe.canvas").locator(".content > .columns").filter({ hasText: "What we do" });
  const cells = row.locator(":scope > .column");
  await row.evaluate(el => (el as HTMLElement).click());
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByRole("radio", { name: "Wide centre", exact: true }).click();
  const read = (columns: Locator) => columns.evaluateAll(els => els.map(el => (el as HTMLElement).style.getPropertyValue("--basis").trim()));
  await expect.poll(() => read(cells)).toEqual(["25%", "50%", "25%"]);
  const content = await cells.allTextContents();
  await page.getByRole("tab", { name: "Container", exact: true }).click();
  await page.locator('[data-command="copy-column-width"]').click();
  const dialog = page.getByRole("dialog", { name: "Copy column width", exact: true });
  const source = dialog.getByRole("combobox", { name: "Copy from", exact: true });
  const apply = dialog.getByRole("button", { name: "Copy width", exact: true });
  await source.selectOption({ label: "Column 2, 50%" });
  await dialog.getByRole("checkbox", { name: "Column 1, 25%", exact: true }).check();
  await expect(dialog.getByText("This width cannot fit those columns.", { exact: false })).toBeVisible();
  await expect(apply).toBeDisabled();
  await source.selectOption({ label: "Column 1, 25%" });
  await dialog.getByRole("checkbox", { name: "Column 2, 50%", exact: true }).check();
  await expect(apply).toBeDisabled();
  await expect.poll(() => read(cells)).toEqual(["25%", "50%", "25%"]);
  await dialog.getByRole("checkbox", { name: "Adjust the other column widths to keep the row full", exact: true }).check();
  await expect(dialog.getByRole("listitem")).toHaveText(["Column 2, 25%", "Column 3, 50%"]);
  await apply.click();
  await expect.poll(() => read(cells)).toEqual(["25%", "25%", "50%"]);
  expect(await cells.allTextContents()).toEqual(content);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect.poll(() => read(cells)).toEqual(["25%", "50%", "25%"]);
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect.poll(() => read(cells)).toEqual(["25%", "25%", "50%"]);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect.poll(() => read(cells)).toEqual(["25%", "25%", "50%"]);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const output = page.getByRole("dialog", { name: "Export as…", exact: true });
  await output.getByRole("radio", { name: /^Static HTML/ }).check();
  await output.getByRole("button", { name: "Export", exact: true }).click();
  await expect(output.locator("code", { hasText: "copy-column-width-html-site-0.1.0.zip" })).toBeVisible();
  const visitor = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const exported = await visitor.newPage();
    await exported.goto("/__e2e__/copy-column-width/");
    await expect.poll(() => read(exported.locator(".content > .columns > .column"))).toEqual(["25%", "25%", "50%"]);
  } finally {
    await visitor.close();
  }
});

test("uses exact custom colours while keeping the palette and inherited controls", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.goto("/");
  await createProject(page, "Precision colours");
  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do", exact: true });
  const inspector = page.locator(".inspector");
  await heading.click();
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).press("Enter");
  async function reveal(id: string) {
    const input = page.locator("#st-" + id);
    const section = inspector.locator("details.property-section").filter({ has: input });
    if (!(await section.evaluate((node: HTMLDetailsElement) => node.open))) await section.locator("summary").click();
    return input;
  }
  const background = await reveal("background");
  await background.click();
  await expect(inspector.getByRole("textbox", { name: "Hex code" })).toBeFocused();
  const hex = inspector.getByRole("textbox", { name: "Hex code" });
  const sample = inspector.getByTestId("precision-colour-sample");
  await hex.fill("#265476");
  await expect(sample).toHaveText("#265476");
  await expect(sample.locator("[aria-hidden]")).toHaveCSS("background-color", "rgb(38, 84, 118)");
  await expect(hex).toHaveAccessibleDescription(/three or six hex digits/i);
  await hex.fill("not a colour");
  await expect(inspector.getByRole("button", { name: "Apply colour", exact: true })).toBeDisabled();
  await expect(sample).toHaveText("Last valid · #265476");
  await expect(hex).toHaveAccessibleDescription(/enter a hex code/i);
  await inspector.getByRole("textbox", { name: "Hex code" }).press("Escape");
  await expect(background).toBeFocused();

  const format = inspector.getByRole("combobox", { name: "Format", exact: true });
  // Move on before the next animation frame, as on a slow computer: the
  // picker must not pull the focus back to its first field.
  await background.evaluate(async (opener: HTMLElement) => {
    opener.click();
    await Promise.resolve();
    opener.closest(".precision-colour")!.querySelector("select")!.focus();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  await expect(format).toBeFocused();
  await format.press("Escape");
  await expect(background).toBeFocused();

  await background.click();
  await format.focus();
  await format.selectOption("RGB");
  await page.waitForTimeout(50); // detect focus stolen on the next animation frame
  await expect(format).toBeFocused();
  await inspector.getByRole("spinbutton", { name: "Red", exact: true }).fill("38");
  await inspector.getByRole("spinbutton", { name: "Green", exact: true }).fill("84");
  await inspector.getByRole("spinbutton", { name: "Blue", exact: true }).fill("118");
  await inspector.getByRole("button", { name: "Apply colour", exact: true }).click();
  await expect(heading).toHaveCSS("background-color", "rgb(38, 84, 118)");
  await expect(inspector.locator("#st-background")).toHaveAttribute("value", "custom-265476");
  await expect(background).toContainText("#265476");
  await expect(background).toHaveAccessibleDescription("#265476");

  const text = await reveal("color");
  await text.click();
  await inspector.getByRole("textbox", { name: "Hex code" }).fill("#fdc");
  await inspector.getByRole("button", { name: "Apply colour", exact: true }).click();
  await expect(heading).toHaveCSS("color", "rgb(255, 221, 204)");
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(heading).not.toHaveCSS("color", "rgb(255, 221, 204)");
  await expect(heading).toHaveCSS("background-color", "rgb(38, 84, 118)");

  const columnControl = page.locator('[data-outline-path="page:home/0/0"]');
  const column = heading.locator("xpath=ancestor::div[contains(concat(' ', normalize-space(@class), ' '), ' column ')][1]");
  await columnControl.press("Enter");
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).press("Enter");
  await (await reveal("gradientFrom")).click(); // Add a gradient
  const gradient = await reveal("gradientFrom");
  await gradient.click();
  await inspector.getByRole("combobox", { name: "Format", exact: true }).selectOption("HSL");
  await inspector.getByRole("spinbutton", { name: "Hue (°)", exact: true }).fill("240");
  await inspector.getByRole("spinbutton", { name: "Saturation (%)", exact: true }).fill("100");
  await inspector.getByRole("spinbutton", { name: "Lightness (%)", exact: true }).fill("50");
  await inspector.getByRole("button", { name: "Apply colour", exact: true }).click();
  await expect(inspector.locator("#st-gradientFrom")).toHaveAttribute("value", "custom-0000ff");
  await inspector.getByRole("slider", { name: "Last colour", exact: true }).focus();
  await (await reveal("gradientTo")).click();
  await inspector.getByRole("textbox", { name: "Hex code" }).fill("#def");
  await inspector.getByRole("button", { name: "Apply colour", exact: true }).click();
  await expect(column).toHaveCSS("background-image", /linear-gradient.*rgb\(0, 0, 255\).*rgb\(221, 238, 255\)/);

  const button = page.frameLocator("iframe.canvas").getByRole("link", { name: "Get in touch", exact: true });
  await button.click();
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).press("Enter");
  await (await reveal("background")).click();
  await inspector.getByRole("textbox", { name: "Hex code" }).fill("#9d431b");
  await inspector.getByRole("button", { name: "Apply colour", exact: true }).click();
  await expect(button).toHaveCSS("background-color", "rgb(157, 67, 27)");
  await expect(button).toHaveAttribute("href", /contact/);

  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(button).toHaveCSS("background-color", "rgb(157, 67, 27)");
  await expect(heading).toHaveCSS("background-color", "rgb(38, 84, 118)");
  await heading.click();
  await columnControl.press("Enter");
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).press("Enter");
  await expect(inspector.locator("#st-gradientFrom")).toHaveAttribute("value", "custom-0000ff");
  // The site's own colours and the default stay one press away.
  await (await reveal("background")).click();
  const swatches = inspector.getByRole("group", { name: "Site colours" });
  await expect(swatches.getByRole("button", { name: "#265476", exact: true })).toBeVisible();
  await swatches.locator('[data-colour="accent"]').click();
  await expect(inspector.locator("#st-background")).toHaveAttribute("value", "accent");
  await swatches.locator("[data-none]").click();
  await expect(inspector.locator("#st-background")).toHaveAttribute("value", "");
});

test("uses a custom palette colour on only the Inspector's selected words as one undo", async ({ page }) => {
  await page.setViewportSize({ width: 2400, height: 950 });
  await page.goto("/");
  await createProject(page, "Selected words colour");
  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do", exact: true });
  await heading.click();
  await page.getByRole("tab", { name: "Editor", exact: true }).click();
  const inspector = page.locator(".inspector");
  const editor = inspector.locator(".rich-text");
  await editor.focus();
  await editor.evaluate(element => {
    const text = element.firstChild!;
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 4);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.locator('[data-command="inline-colour"]').click();
  const palette = inspector.getByRole("group", { name: "Colour of the selected words" });
  await palette.getByRole("button", { name: /^Custom colour:/ }).click({ timeout: 5000 });
  await palette.getByRole("textbox", { name: "Hex code", exact: true }).fill("#1b4d75");
  await palette.getByRole("button", { name: "Apply colour", exact: true }).press("Enter");
  const selected = heading.locator("span.has-inline-color");
  await expect(selected).toHaveText("What");
  await expect(selected).toHaveCSS("color", "rgb(27, 77, 117)");
  await expect(heading).toHaveText("What we do");
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(selected).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).press("Enter");
  await expect(selected).toHaveCSS("color", "rgb(27, 77, 117)");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(selected).toHaveText("What");
  await expect(selected).toHaveCSS("color", "rgb(27, 77, 117)");
});
