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
