import { clickRibbonCommand } from "./fixtures/ribbon";
import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("opens semantic regions without editing and keeps insertion in the task tabs", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Contextual Ribbon");
  const canvas = page.frameLocator("iframe.canvas");
  const banner = canvas.getByRole("banner");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const tab = (name: string) => ribbon.getByRole("tab", { name, exact: true });
  await expect(banner).toBeVisible();
  await expect(tab("Elements")).toBeVisible();
  await expect(tab("Components")).toBeVisible();
  await expect(tab("Header")).toHaveCount(0);
  const headingCount = await banner.getByRole("heading").count();

  await tab("General").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab("Container")).toBeFocused();
  await expect(tab("Container")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-command="add-hero"]')).toHaveCount(0);

  await tab("Regions").click();
  await page.locator('[data-command="region-open-header"]').click();
  await expect(tab("Header")).toHaveAttribute("aria-selected", "true");
  await expect(tab("Header")).toBeFocused();
  await expect(banner.getByRole("heading")).toHaveCount(headingCount);
  await expect(page.locator('[data-command="header-add-container"]')).toHaveCount(0);

  await tab("Components").click();
  await clickRibbonCommand(page, "header-add-container", "Site parts");
  const picker = page.getByRole("dialog", { name: "Add container" });
  await picker.getByRole("button", { name: "Add stacked group" }).click();
  await expect(banner.locator('[data-studiora-selected].group')).toHaveCount(1);
  await tab("Elements").click();
  await page.locator('[data-command="insert-heading"]').click();
  await expect(banner.getByRole("heading")).toHaveCount(headingCount + 1);

  await page.keyboard.press("Control+k");
  const search = page.getByRole("searchbox", { name: "Find a command" });
  await search.fill("Edit slideshow");
  await search.press("Enter");
  await expect(tab("Slideshow")).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("Control+F1");
  await tab("Regions").click();
  await page.locator('[data-command="region-open-slideshow"]').click();
  await expect(tab("Slideshow")).toHaveAttribute("aria-selected", "true");
  await page.locator('[data-command="open-slideshow-insert"]').click();
  await expect(tab("Components")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-command="insert-slideshow"]')).toBeVisible();
});

test("reveals only applicable element tabs and returns to the workspace on deselection", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Selection Ribbon");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const format = ribbon.getByRole("tab", { name: "Format", exact: true });
  const editor = ribbon.getByRole("tab", { name: "Editor", exact: true });
  const table = ribbon.getByRole("tab", { name: "Table Layout", exact: true });
  await expect(format).toHaveCount(0);
  await expect(editor).toHaveCount(0);
  await expect(table).toHaveCount(0);
  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" });
  await heading.click();
  await expect(format).toBeVisible();
  await expect(editor).toBeVisible();
  await expect(table).toHaveCount(0);
  await expect(ribbon.locator('[role="tab"].contextual')).toHaveCount(2);
  await expect(ribbon.getByRole("tab", { name: "General", exact: true })).toHaveAttribute("aria-selected", "true");
  await format.click();
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(format).toHaveCount(0);
  await expect(editor).toHaveCount(0);
  await expect(ribbon.getByRole("tab", { name: "General", exact: true })).toHaveAttribute("aria-selected", "true");
});

test("View controls the canvas directly and table design stays separate from structure", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Ribbon groups");
  const canvas = page.frameLocator("iframe.canvas");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const tab = (name: string) => ribbon.getByRole("tab", { name, exact: true });
  const command = (id: string) => page.locator(`[data-command="${id}"]`);
  await expect(tab("View")).toBeVisible();
  await tab("View").click();
  const viewport = page.locator("iframe.canvas");
  await command("view-device-mobile").click();
  await expect(viewport).toHaveCSS("width", "390px");
  await command("view-grid").click();
  await expect(page.locator(".canvas-grid")).toBeVisible();
  await command("view-focus").click();
  await expect(page.getByRole("complementary", { name: "Outline", exact: true })).toBeHidden();
  await command("view-focus").click();
  await command("view-device-desktop").click();
  await expect(tab("Table Design")).toHaveCount(0);
  await canvas.getByRole("heading", { name: "What we do" }).click();
  await tab("Components").click();
  await command("insert-table").click();
  await canvas.getByRole("cell", { name: "Monday", exact: true }).click();
  await expect(tab("Table Design")).toBeVisible();
  await expect(tab("Table Layout")).toBeVisible();
  await expect(ribbon.locator('[role="tab"].contextual')).toHaveCount(2);
  await expect(tab("Components")).toHaveAttribute("aria-selected", "true");
  await tab("Table Design").click();
  await expect(command("row-below")).toHaveCount(0);
  const headers = canvas.locator("figure.table th");
  await expect(headers).toHaveCount(2);
  await command("table-header-row").click();
  await expect(headers).toHaveCount(0);
  await command("table-header-row").click();
  await expect(headers).toHaveCount(2);
  await tab("Table Layout").click();
  await expect(command("row-below")).toBeEnabled();
  await expect(command("table-header-row")).toHaveCount(0);
  await tab("Table Design").click();
  await command("table-caption").click();
  await expect(page.getByRole("textbox", {name: "Caption", exact: true})).toBeFocused();
  await page.getByRole("textbox", {name: "Caption", exact: true}).fill("Opening hours");
  await expect(canvas.getByText("Opening hours", {exact: true})).toBeVisible();
});

test.describe("slideshow help on touch", () => {
  test.use({ hasTouch: true });
  test("Manage slides exposes the next step without hover", async ({ page }) => {
    await page.setViewportSize({ width: 1660, height: 900 });
    await page.goto("/");
    await createProject(page, "Touch slide help");
    const ribbon = page.getByRole("tablist", { name: "Ribbon" });
    await ribbon.getByRole("tab", { name: "Components", exact: true }).tap();
    await clickRibbonCommand(page, "insert-slideshow", "Slideshow and sidebar");
    await ribbon.getByRole("tab", { name: "Slideshow", exact: true }).tap();
    await page.getByRole("button", { name: "Manage slides", exact: true }).tap();
    const panel = page.getByRole("region", { name: "Slides", exact: true });
    const help = panel.getByRole("button", { name: "How to edit a slide" });
    await help.tap({ timeout: 5000 });
    await expect(help).toHaveAttribute("aria-expanded", "true");
    await expect(panel.getByText("Choose a slide to add text or an image.")).toBeVisible();
  });
});

test("the slideshow's Manage slides route targets the chosen slide for image and text", async ({ page, context }) => {
  const liveWordPress = process.env.STUDIORA_REAL_WORDPRESS_IMAGE === "1";
  if (liveWordPress) test.setTimeout(240_000);
  await page.setViewportSize({ width: 1660, height: 900 });
  await page.goto("/");
  await createProject(page, "Slideshow authoring");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "insert-slideshow", "Slideshow and sidebar");
  await ribbon.getByRole("tab", { name: "Slideshow", exact: true }).click();
  const manage = page.getByRole("button", { name: "Manage slides", exact: true });
  for (let step = 0; step < 12 && !await manage.evaluate(el => el === document.activeElement); step++) {
    await page.keyboard.press("Tab");
  }
  await expect(manage).toBeFocused();
  await expect(page.getByRole("tooltip")).toContainText("Choose a slide to add text or an image.", { timeout: 5000 });
  await manage.hover();
  await page.mouse.move(4, 4);
  // Cross the pointer-exit grace period while keyboard focus is unchanged.
  await page.waitForTimeout(230);
  await expect(manage).toBeFocused();
  await expect(page.getByRole("tooltip")).toContainText("Choose a slide to add text or an image.", { timeout: 250 });
  await page.keyboard.press("Escape");
  await expect(manage).toBeFocused();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("region", { name: "Slides", exact: true });
  await expect(panel.locator('[data-part="name"]')).toHaveCount(2);
  await panel.getByRole("button", { name: "Add slide", exact: true }).click();
  await expect(panel.getByText("Slide 3 / 3", { exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "Add text", exact: true }).click();
  const track = page.frameLocator("iframe.canvas").locator(".studiora-slideshow > .slides");
  const third = track.locator(":scope > *").nth(2);
  await expect(third.locator("p")).toHaveCount(1);
  await expect(track.locator(":scope > *").nth(0).locator("p")).toHaveCount(0);
  await expect(track.locator(":scope > *").nth(1).locator("p")).toHaveCount(0);
  await page.locator('[data-command="select-slideshow"]').click();
  await panel.locator('[data-row="2"] [data-part="name"]').click();
  await panel.getByRole("button", { name: "Add image…", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "Add image", exact: true });
  const picture = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=", "base64");
  await picker.getByLabel("Image files").setInputFiles({ name: "slide-image.png", mimeType: "image/png", buffer: picture });
  await picker.getByRole("button", { name: "Insert image", exact: true }).click();
  await expect(third.locator('img[src$="/slide-image.png"]')).toHaveJSProperty("naturalWidth", 2);
  await expect(track.locator(":scope > *").nth(0).locator("img")).toHaveCount(0);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(third.locator("p")).toHaveCount(1);
  await expect(third.locator('img[src$="/slide-image.png"]')).toHaveJSProperty("naturalWidth", 2);
  await ribbon.getByRole("tab", { name: "Regions", exact: true }).click();
  await page.locator('[data-command="region-open-slideshow"]').click();
  await clickRibbonCommand(page, "slide-nav", "Navigation");
  const position = page.getByRole("combobox", { name: "Arrow position", exact: true });
  await expect(position).toBeFocused();
  await position.selectOption("top-center");
  await page.getByRole("combobox", { name: "Arrow style", exact: true }).selectOption("arrow");
  const indicators = page.getByRole("combobox", { name: "Slide indicators", exact: true });
  const show = page.frameLocator("iframe.canvas").locator(".studiora-slideshow");
  await indicators.selectOption("dashes");
  await expect(show).toHaveClass(/indicators-dashes/);
  await indicators.selectOption("lines");
  await expect(show).toHaveClass(/indicators-lines/);
  await indicators.selectOption("none");
  await expect(show.locator(":scope > .slideshow-dots")).toHaveCount(0);
  await indicators.selectOption("numbers");
  await expect(show).toHaveClass(/arrows-top-center.*arrows-arrow.*indicators-numbers/);
  await expect(show.locator(":scope > .slideshow-dots a")).toHaveText(["1", "2", "3"]);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(show).toHaveClass(/arrows-top-center.*arrows-arrow.*indicators-numbers/);
  if (!liveWordPress) return;
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, character) => Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: [project], timeout: 185_000 });
    expect(response.ok(), method).toBe(true);
    return response.json();
  };
  const live = await call("StartLive");
  try {
    expect(live.state).toBe("running");
    const url = new URL(live.url);
    await context.addCookies([{ name: "playground_auto_login_already_happened", value: "1", url: url.origin }]);
    const visitor = await context.newPage();
    await visitor.setViewportSize({ width: 390, height: 850 });
    try {
      expect((await visitor.goto(url.href))?.status()).toBe(200);
      const guest = visitor.locator(".wp-block-group.studiora-slideshow");
      await expect(guest).toHaveClass(/arrows-top-center.*arrows-arrow.*indicators-numbers/);
      const next = guest.getByRole("button", { name: "Next slide", exact: true });
      const numbered = guest.getByRole("button", { name: "Slide 3", exact: true });
      await expect(next).toHaveText("→");
      await expect(numbered).toHaveText("3");
      await numbered.click();
      await expect(numbered).toHaveAttribute("aria-current", "true");
      await expect(guest.locator(":scope > .slides > .is-current img")).toHaveJSProperty("naturalWidth", 2);
    } finally { await visitor.close(); }
  } finally { await call("StopLive"); }
});
