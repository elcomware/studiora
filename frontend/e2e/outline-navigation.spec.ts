import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

test("finds pages and nested elements independently in a large project", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Long outline");
  const id = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const hash = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${hash}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", id);
  const home = design.pages.find((p) => p.home)!;
  home.nodes = Array.from({ length: 45 }, (_, i) => ({
    type: "group",
    children: [{ type: "heading", props: { text: `Chapter ${i + 1}`, anchor: `chapter-${i + 1}` } }],
  }));
  design.pages.push(...Array.from({ length: 120 }, (_, i) => ({
    ...home, home: false, id: `reference-${i + 1}`, slug: `reference-${i + 1}`,
    title: `Reference item ${i + 1}`, nodes: [],
  })));
  const save = await call("SaveDesign", id, design);
  expect(save.saved, JSON.stringify(save.issues)).toBe(true);
  await page.reload();

  const outline = page.getByRole("complementary", { name: "Outline", exact: true });
  const pages = outline.locator(".editor-outline-pages .outline-scroll");
  const structure = outline.locator(".editor-page-structure .outline-scroll");
  const pageSearch = outline.getByRole("searchbox", { name: "Find a page" });
  const elementSearch = outline.getByRole("searchbox", { name: "Find an element" });
  await expect(elementSearch).toBeInViewport();
  await expect.poll(() => pages.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(500);
  await expect.poll(() => structure.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(150);
  await pages.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(elementSearch).toBeInViewport();
  expect(await structure.evaluate((el) => el.scrollTop)).toBe(0);

  await pageSearch.fill("reference-120");
  await expect(outline.getByRole("button", { name: "Reference item 120", exact: true })).toBeVisible();
  await expect(pageSearch).toBeFocused();
  await expect(elementSearch).toBeVisible();
  await elementSearch.fill("#chapter-45");
  const hit = structure.getByRole("button", { name: "Heading: Chapter 45", exact: true });
  await expect(hit).toHaveAttribute("data-outline-path", `page:${home.id}/44/0`);
  await expect(structure.locator(".outline-node-line")).toHaveCount(2);
  await hit.click();
  await expect(hit).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("complementary", { name: "Inspector" }).getByRole("heading", { name: "Heading" })).toBeVisible();

  // The compact shortcut can be discovered without a pointing device.
  const add = outline.getByRole("button", { name: "Add page", exact: true });
  await pageSearch.focus();
  await page.keyboard.press("Tab");
  await expect(add).toBeFocused();
  const tip = outline.locator(".outline-tooltip");
  await expect(tip).toBeVisible();
  await add.press("Escape");
  await expect(tip).toBeHidden();
  await add.press("Enter");
  await expect(page.locator("dialog.app-dialog[open]").getByRole("textbox")).toBeVisible();
});

test("finds reusable regions and elements without unfolding every template", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Structure search");
  await page.getByRole("tab", { name: "Pages", exact: true }).click();
  await page.locator('[data-command="templates-parts"]').click();
  const tool = page.getByRole("dialog", { name: "Templates and parts" });
  const field = tool.getByRole("searchbox", { name: "Find a template, part, or element" });
  await field.fill("footer");
  await expect(tool.getByRole("button", { name: "Footer", exact: true })).toBeVisible();
  await expect(tool.getByRole("button", { name: "Header", exact: true })).toHaveCount(0);
  await field.fill("made with Studiora");
  await expect(tool.getByRole("button", { name: "Paragraph: Made with Studiora.", exact: true })).toBeVisible();
  await field.fill("not a real element");
  await expect(tool.getByRole("status").filter({ hasText: "No templates or parts match" })).toBeVisible();
  await field.press("Escape");
  await expect(field).toBeEmpty();
  await expect(tool.getByRole("button", { name: "Header", exact: true })).toBeVisible();
});

test("the left panel widens, says what containers hold, shows rows on the canvas and drags any of them", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Outline panel");
  const outline = page.getByRole("complementary", { name: "Outline", exact: true });
  const tree = outline.locator(".editor-page-structure");
  const row = (path: string) => tree.locator(`[data-outline-path="page:home/${path}"]`);
  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();

  // Dragging the edge widens the panel; the width is kept, and stays within its limits.
  const edge = page.getByRole("separator", { name: "Resize the page outline" });
  const width = () => outline.evaluate((el) => Math.round(el.getBoundingClientRect().width));
  expect(await width()).toBe(230);
  const grip = (await edge.boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 200);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 + 120, grip.y + 200, { steps: 5 });
  await page.mouse.up();
  expect(await width()).toBe(350);
  await edge.press("ArrowRight");
  expect(await width()).toBe(370);
  await page.reload();
  await expect.poll(width).toBe(370);
  await edge.press("End");
  expect(await width()).toBe(480);
  await edge.press("Home");
  expect(await width()).toBe(230);

  // A plain container is told apart by its first heading, which keeps its name short.
  await expect(row("0")).toHaveAccessibleDescription(/^What we do/);
  await expect(row("0").locator("xpath=..").locator(".outline-node-hint")).toHaveText("What we do");

  // One button opens every row and closes them again.
  const rows = tree.locator("[data-outline-path]");
  const closed = await rows.count();
  await tree.getByRole("button", { name: "Open every row", exact: true }).click();
  await expect(row("0/0/0")).toBeVisible();
  expect(await rows.count()).toBeGreaterThan(closed);
  await tree.getByRole("button", { name: "Close every row", exact: true }).click();
  await expect(rows).toHaveCount(closed);
  await tree.getByRole("button", { name: "Open every row", exact: true }).click();

  // Pointing at a row outlines its element, without choosing it.
  const second = canvas.locator('[data-studiora="page:home/0/1"]');
  await row("0/1").hover();
  await expect(second).toHaveAttribute("data-studiora-host-hovered", "");
  await outline.getByRole("searchbox", { name: "Find a page" }).hover();
  await expect(second).not.toHaveAttribute("data-studiora-host-hovered");
  await expect(tree.locator('[aria-current="true"]')).toHaveCount(0);

  // A row that is not chosen can be dragged too.
  const from = (await row("0/0/0").boundingBox())!, to = (await row("0/1").boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 26, from.y + from.height / 2 + 6, { steps: 4 });
  await page.mouse.move(to.x + 20, to.y + to.height / 2, { steps: 12 });
  await page.mouse.move(to.x + 21, to.y + to.height / 2 + 1);
  await page.mouse.up();
  await expect(second.getByRole("heading", { name: "What we do" })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(canvas.locator('[data-studiora="page:home/0/0"]').getByRole("heading", { name: "What we do" })).toBeVisible();

  // An element picked on the canvas brings its row into view.
  await page.setViewportSize({ width: 1366, height: 620 });
  await canvas.getByRole("heading", { name: "What we do" }).click();
  await expect(tree.locator('[aria-current="true"]')).toBeInViewport({ ratio: 1 });
});
