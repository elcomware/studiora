import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

// WebKit's window sends no events from the canvas, so clicks take another way in.
for (const [engine, userAgent] of [
  ["Chromium", undefined],
  ["WebKit", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15"],
] as const) test.describe(engine, () => {
  test.use(userAgent ? { userAgent } : {});
  test("adds tabs, writes in them on the page and arranges them", async ({ page }) => {
    await page.goto("/");
    await createProject(page, `Tabs ${engine}`);
    await page.getByRole("tab", { name: "Components", exact: true }).click();
    await page.getByRole("button", { name: "Add Tabs", exact: true }).click();
    const canvas = page.frameLocator("iframe").first();
    const inspector = page.locator(".inspector");
    const labels = canvas.locator(".studiora-tab-label");
    const panels = canvas.locator(".studiora-tab");
    await expect(labels).toHaveText(["First tab", "Second tab", "Third tab"]);
    const row = (name: string) => inspector.locator('[data-part="name"]').filter({ hasText: name });
    await row("First tab").click();
    await inspector.getByLabel("Name of tab 1", { exact: true }).fill("Rooms");
    await row("Third tab").click();
    await inspector.getByRole("button", { name: "Move Third tab earlier" }).click();
    await expect(labels).toHaveText(["Rooms", "Third tab", "Second tab"]);
    await expect(row("Third tab")).toHaveAttribute("aria-expanded", "true");

    // The handle moves a row by key and by dragging; Escape puts it back.
    const grip = (name: string) => inspector.getByRole("button", { name: `Reorder ${name}` });
    await grip("Rooms").press("ArrowDown");
    await expect(labels).toHaveText(["Third tab", "Rooms", "Second tab"]);
    await expect(grip("Rooms")).toBeFocused();
    await expect(inspector.getByText("Rooms: place 2 of 3")).toBeAttached();
    await row("Third tab").click();
    const drag = async (from: string, onto: string) => {
      const start = (await grip(from).boundingBox())!, end = (await grip(onto).boundingBox())!;
      await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
      await page.mouse.down();
      await page.mouse.move(start.x + 20, end.y + end.height / 2 - 6, { steps: 6 });
      await page.mouse.move(start.x + 20, end.y + end.height / 2 - 3, { steps: 2 });
    };
    await drag("Second tab", "Third tab");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(labels).toHaveText(["Third tab", "Rooms", "Second tab"]);
    await drag("Second tab", "Third tab");
    await page.mouse.up();
    await expect(labels).toHaveText(["Second tab", "Third tab", "Rooms"]);
    await page.getByRole("button", { name: "Undo", exact: true }).first().click();
    await expect(labels).toHaveText(["Third tab", "Rooms", "Second tab"]);
    await grip("Rooms").press("ArrowUp");
    await expect(labels).toHaveText(["Rooms", "Third tab", "Second tab"]);
    await inspector.getByRole("button", { name: "Add tab", exact: true }).click();
    await inspector.getByRole("button", { name: "Remove New tab" }).click();
    await inspector.getByRole("button", { name: "Remove tab", exact: true }).click();
    await expect(labels).toHaveCount(3);
    await inspector.getByLabel("Open first", { exact: true }).selectOption({ label: "Third tab" });
    await expect(labels.nth(1)).toHaveAttribute("aria-selected", "true");

    // Clicking a tab opens it; clicking again writes its name.
    await labels.nth(2).click();
    await expect(panels.nth(2)).toBeVisible();
    await expect(panels.nth(1)).toBeHidden();
    await labels.nth(2).click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Prices");
    await page.keyboard.press("Enter");
    await expect(labels.nth(2)).toHaveText("Prices");
    await expect(inspector.getByRole("textbox", { name: "Tab name", exact: true })).toHaveValue("Prices");

    // The tab stays open while the person works in it, and elsewhere.
    await panels.nth(2).locator("p").click();
    await expect(panels.nth(2)).toBeVisible();
    await canvas.locator("h1").first().click();
    await expect(panels.nth(2)).toBeVisible();
    await expect(page.getByText("All changes saved")).toBeVisible();
  });
});

test("works as tabs for visitors, by keyboard, by link and in Arabic", async ({ page }) => {
  const runtime = async (file: string) => {
    const response = await page.request.get(`/__e2e__/${file}`);
    expect(response.ok()).toBe(true);
    return response.text();
  };
  const markup = (dir: string) => `<html dir="${dir}"><main class="studiora-tabs">
    <details class="studiora-tab" id="rooms"><summary>Rooms</summary><p>Two rooms</p></details>
    <details class="studiora-tab" open><summary>Prices</summary><p>Free</p></details>
    <details class="studiora-tab"><summary>Visit</summary><p id="map">By bus</p></details></main><a href="#map">Map</a></html>`;
  const start = async (dir = "ltr") => {
    await page.goto("about:blank");
    await page.setContent(markup(dir));
    await page.addStyleTag({ content: await runtime("tabs.css") });
    await page.addScriptTag({ content: await runtime("tabs.js") });
  };
  const tab = (name: string) => page.getByRole("tab", { name });
  await start();
  await expect(tab("Prices")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "Prices" })).toHaveText("Free");
  await expect(page.getByText("Two rooms")).toBeHidden();
  await tab("Prices").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab("Visit")).toBeFocused();
  await expect(page.getByText("By bus")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(tab("Rooms")).toBeFocused();
  await page.keyboard.press("End");
  await expect(tab("Visit")).toBeFocused();
  await tab("Rooms").click();
  await expect(page.locator("#rooms")).toBeVisible();
  await page.getByRole("link", { name: "Map" }).click();
  await expect(page.getByText("By bus")).toBeVisible();
  await start("rtl");
  await tab("Prices").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab("Rooms")).toBeFocused();
});
