import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

test("groups the exact Structure range, changes layout only by choice and keeps one Undo", async ({ page, browser }) => {
  await page.goto("/");
  await createProject(page, "Outline grouping proof");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  const original = [
    { type: "heading", props: { text: "Grouping heading", anchor: "grouping-heading", level: "2" } },
    { type: "paragraph", props: { text: "Selected description", anchor: "grouping-copy" } },
    { type: "paragraph", props: { text: "Unchanged neighbor", anchor: "grouping-neighbor" } },
  ];
  design.pages![0].nodes = original;
  expect((await call("SaveDesign", project, design)).saved).toBe(true);
  await page.reload();
  const outline = page.getByRole("region", { name: "Structure: Home" });
  const first = outline.locator('button[data-outline-path="page:home/0"]');
  const second = outline.locator('button[data-outline-path="page:home/1"]');
  const canvas = page.frameLocator("iframe.canvas");

  await first.click();
  await second.press("Shift+Enter");
  const commands = outline.getByRole("group", { name: "Group selected blocks" });
  await expect(commands.getByRole("status")).toHaveText("2 blocks selected");
  expect((await call("LoadWorkspace", project)).design.pages[0].nodes).toMatchObject(original);
  await second.press("Control+g");
  await expect(canvas.locator("#grouping-heading + #grouping-copy")).toBeVisible();
  await expect(canvas.locator("#grouping-heading + #grouping-copy + #grouping-neighbor")).toHaveCount(0);
  await expect(first).toHaveAccessibleName("Group");
  await expect(outline.getByRole("button", { name: "Ungroup", exact: true })).toBeVisible();
  await expect(first).toBeFocused();
  await first.press("Control+Shift+g");
  await expect(canvas.locator("#grouping-heading + #grouping-copy + #grouping-neighbor")).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(first).toHaveAccessibleName("Group");
  await first.press("Control+Shift+g");
  await expect(first).toHaveAccessibleName("Heading: Grouping heading");

  await first.click();
  await second.click({ modifiers: ["Shift"] });
  await expect(commands.getByRole("status")).toHaveText("2 blocks selected");
  const filter = outline.getByRole("searchbox", { name: "Find an element" });
  await filter.fill("Grouping heading");
  await expect(commands).toHaveCount(0);
  await filter.fill("");
  await first.click();
  await second.click({ modifiers: ["Shift"] });
  await commands.getByRole("button", { name: "Group horizontally", exact: true }).click();
  await expect(first).toHaveAccessibleName("Group");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  const saved = (await call("LoadWorkspace", project)).design.pages[0].nodes;
  expect(saved).toMatchObject([{ type: "group", props: { layout: "row" }, children: original.slice(0, 2) }, original[2]]);
  await page.reload();
  await expect(canvas.locator("#grouping-heading + #grouping-copy")).toBeVisible();
  expect((await call("ExportAs", project, "html")).artifacts).toHaveLength(1);
  const guest = await browser.newContext({ javaScriptEnabled: false });
  const published = await guest.newPage();
  const response = await published.goto(new URL("/__e2e__/outline-grouping-proof/", page.url()).href);
  expect(response?.status()).toBe(200);
  await expect(published.locator("#grouping-heading + #grouping-copy")).toBeVisible();
  await expect(published.locator("#grouping-heading + #grouping-copy + #grouping-neighbor")).toHaveCount(0);
  await guest.close();

  await first.click();
  await outline.getByRole("button", { name: "Ungroup", exact: true }).click();
  await expect(canvas.locator("#grouping-heading + #grouping-copy + #grouping-neighbor")).toBeVisible();
  await expect(first).toBeFocused();

  // The heading is selected already, so a click writes in it; Escape ends that.
  await canvas.locator("#grouping-heading").click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+g");
  await expect(first).toHaveAccessibleName("Group");
  await page.keyboard.press("Control+Shift+g");
  await expect(first).toHaveAccessibleName("Heading: Grouping heading");
  expect(await filter.evaluate(input => input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "g", ctrlKey: true, bubbles: true, cancelable: true,
  })))).toBe(true);
  await expect(first).toHaveAccessibleName("Heading: Grouping heading");

  await page.setViewportSize({ width: 1024, height: 768 });
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();
  const structure = page.locator(".editor-page-structure");
  await structure.locator('button[data-outline-path="page:home/0"]').click();
  await structure.locator('button[data-outline-path="page:home/1"]').press("Shift+Enter");
  const french = structure.getByRole("group", { name: "Grouper les blocs sélectionnés" });
  await expect(french.getByRole("status")).toHaveText("2 blocs sélectionnés");
  await expect(french.getByRole("button", { name: "Grouper verticalement" })).toBeVisible();
  await expect(french.getByRole("button", { name: "Grouper horizontalement" })).toBeVisible();
  const panel = await structure.boundingBox();
  const control = await french.boundingBox();
  expect(control!.width).toBeLessThanOrEqual(panel!.width + 1);
});
