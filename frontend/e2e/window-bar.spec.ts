import { expect, test, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

// The bar that Studiora draws where the desktop window has none. Chromium
// proves the layout and what each part asks for; the native smoke and the
// installed Windows check press the same buttons on real windows.
async function ownBar(page: Page, windowBar = true) {
  await page.route("**/call/3966599026", (route) => route.fulfill({ json: { browser: false, nativeWriter: false, windowBar } }));
  await page.addInitScript(() => {
    const asked: string[] = [];
    Object.assign(window, { askedOfTheWindow: asked });
    window.addEventListener("studiora:e2e:window", (event) => asked.push((event as CustomEvent<string>).detail));
  });
}
const asked = (page: Page) => page.evaluate(() => (window as unknown as { askedOfTheWindow: string[] }).askedOfTheWindow.splice(0));
const strip = (page: Page) => page.evaluate(() => {
  const shown = document.querySelector(".studio > .quickbar") ?? document.querySelector(".window-bar");
  const { top, left, right, height } = shown!.getBoundingClientRect();
  return { top, left, width: right - left, height };
});

test("the launcher carries the window bar and Home still fits the window", async ({ page }) => {
  await ownBar(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Welcome to Studiora" })).toBeVisible();
  const width = page.viewportSize()!.width;
  expect(await strip(page)).toEqual({ top: 0, left: 0, width, height: 36 });
  expect(await page.locator("main.content").evaluate((main) => main.scrollHeight - main.clientHeight)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: "Minimise window" }).click();
  await page.getByRole("button", { name: "Maximise window" }).click();
  await page.getByRole("button", { name: "Restore window" }).click();
  await page.getByRole("button", { name: "Close window" }).click();
  expect(await asked(page)).toEqual(["minimise", "toggle-maximise", "toggle-maximise", "close"]);

  // A press alone does not move the window; a drag does, once.
  await page.mouse.move(600, 18);
  await page.mouse.down();
  await page.mouse.move(601, 18);
  expect(await asked(page)).toEqual([]);
  await page.mouse.move(620, 22);
  await page.mouse.move(640, 24);
  await page.mouse.up();
  expect(await asked(page)).toEqual(["studiora:window-move"]);
  await page.mouse.dblclick(600, 18);
  expect(await asked(page)).toEqual(["toggle-maximise"]);
  expect(await page.evaluate(() => String(getSelection()))).toBe("");
  // The page below the bar is not a handle.
  await page.mouse.move(600, 120);
  await page.mouse.down();
  await page.mouse.move(640, 130);
  await page.mouse.up();
  expect(await asked(page)).toEqual([]);
});

test("in Studio the project bar is the window bar, also under an open dialog", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Window bar");
  await ownBar(page);
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.reload();
  await expect(page.locator(".studio-project-bar")).toBeVisible();
  expect(await strip(page)).toEqual({ top: 0, left: 0, width: 1024, height: 36 });
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(640);
  // The saved status never slides under the window buttons.
  const overlap = () => page.evaluate(() => {
    const buttons = document.querySelector("#root > .window-buttons")!.getBoundingClientRect();
    return [...document.querySelectorAll(".project-save-state > *")].filter((part) => part.getBoundingClientRect().right > buttons.left).length;
  });
  expect(await overlap()).toBe(0);

  // A project exports to any CMS, so the bar names none (File > Project info does).
  await expect(page.locator(".studio-project-bar")).not.toContainText("WordPress");

  // A button in the bar is a button, not a handle.
  const undo = (await page.locator(".project-editing-actions button").last().boundingBox())!;
  await page.mouse.move(undo.x + 5, undo.y + 5);
  await page.mouse.down();
  await page.mouse.move(undo.x + 60, undo.y + 5);
  await page.mouse.up();
  expect(await asked(page)).toEqual([]);

  await page.getByRole("button", { name: "Website settings", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect((await dialog.boundingBox())!.y).toBeGreaterThanOrEqual(36);
  await page.mouse.move(500, 18);
  await page.mouse.down();
  await page.mouse.move(540, 20);
  await page.mouse.up();
  await dialog.getByRole("button", { name: "Minimise window" }).click();
  expect(await asked(page)).toEqual(["studiora:window-move", "minimise"]);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "File", exact: true }).or(page.getByRole("tab", { name: "File", exact: true })).first().click();
  const file = page.locator("dialog.file-backstage");
  await expect(file).toBeVisible();
  expect((await file.boundingBox())!.y).toBe(36);
  await file.getByRole("button", { name: "Close window" }).click();
  expect(await asked(page)).toEqual(["close"]);
});

test("a window with the system's bar gets no second one", async ({ page }) => {
  await ownBar(page, false);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Welcome to Studiora" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close window" })).toHaveCount(0);
  await expect(page.locator(".sidebar .brand")).toBeVisible();
});

test("a web browser shows the same bar without window buttons", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Same bar");
  const studio = page.url();
  const shell = "**/call/3966599026";
  await page.route(shell, (route) => route.fulfill({ json: { browser: true } }));
  await page.goto("/");
  await expect(page.locator(".window-bar")).toBeVisible();
  expect((await strip(page)).height).toBe(36);
  await expect(page.locator(".window-button")).toHaveCount(0);
  await page.goto(studio);
  const bar = page.locator(".studio-project-bar");
  await expect(bar).toBeVisible();
  const places = () => bar.evaluate((header) => [".window-mark", ".back", ".project-editing-actions", ".project-identity strong"]
    .map((part) => { const box = header.querySelector(part)!.getBoundingClientRect(); return [part, Math.round(box.x), Math.round(box.y)]; }));
  const web = { bar: await strip(page), places: await places() };
  await expect(page.locator(".window-button")).toHaveCount(0);
  await expect(bar).toContainText("All changes saved");
  await page.unroute(shell);
  await ownBar(page);
  await page.reload();
  await expect(page.locator(".window-button")).toHaveCount(3);
  await expect(bar).toBeVisible();
  expect({ bar: await strip(page), places: await places() }).toEqual(web);
});
