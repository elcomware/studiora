import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc, DNode } from "../src/studio/doc";

test("keeps adaptive cards ordered and reports the actual preview column count", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await createProject(page, "Adaptive cards");
  const dir = new URL(page.url()).searchParams.get("studio");
  expect(dir).toBeTruthy();
  const read = async (): Promise<Doc> => {
    const response = await page.request.post("/call/1548551897", { data: [dir] });
    expect(response.ok()).toBe(true);
    return (await response.json()).design;
  };
  await page.getByRole("tab", { name: "Container", exact: true }).click();
  await page.locator('[data-command="container-add"]').press("Enter");
  const dialog = page.getByRole("dialog", { name: "Add container", exact: true });
  await dialog.getByRole("button", { name: /Adaptive grid/ }).press("Enter");
  await expect(dialog).toHaveCount(0);
  const inspector = page.locator("aside.inspector");
  const field = inspector.getByRole("spinbutton", { name: "Minimum card width (px)", exact: true });
  await expect(field).toHaveValue("240");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  const seeded = await read();
  expect(seeded.schema).toBe(18);
  const find = (nodes: DNode[] | null | undefined): DNode | undefined => {
    for (const node of nodes ?? []) {
      if (node.props?.layout === "adaptive-grid") return node;
      const child = find(node.children);
      if (child) return child;
    }
  };
  const target = find(seeded.pages![0].nodes)!;
  expect(target).toBeTruthy();
  target.props = { ...target.props, gap: "24px", anchor: "adaptive-proof" };
  const names = Array.from({ length: 7 }, (_, index) => `Card ${index+1}`);
  target.children = names.map(text => ({ type: "heading", props: { text } }));
  const save = await page.request.post("/call/2022586983", { data: [dir, seeded] });
  expect(save.ok()).toBe(true);
  expect((await save.json()).saved).toBe(true);
  await page.reload();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const grid = canvas.locator("#adaptive-proof");
  await expect(grid.getByRole("heading")).toHaveText(names);
  // Select the actual Group from its authored outline, not one of its cards.
  const path = await grid.getAttribute("data-studiora");
  expect(path).toBeTruthy();
  await page.locator(`[data-outline-path="${path}"]`).press("Enter");
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await expect(field).toHaveValue("240");
  const apply = inspector.getByRole("button", { name: "Apply minimum width", exact: true });
  await field.fill("159");
  await expect(apply).toBeDisabled();
  expect(find((await read()).pages![0].nodes)?.props?.gridMinCardWidth).toBe("240");
  await field.fill("200");
  await apply.press("Enter");
  await expect(grid).toHaveCSS("--studiora-card-min", "200px");
  const controls = page.getByRole("complementary", { name: "Outline", exact: true });
  await controls.getByRole("button", { name: "Adaptive grid", exact: true }).focus();
  await page.keyboard.press("Control+z");
  await expect(grid).toHaveCSS("--studiora-card-min", "240px");
  await expect(grid.getByRole("heading")).toHaveText(names);
  await page.keyboard.press("Control+Shift+z");
  await expect(grid).toHaveCSS("--studiora-card-min", "200px");

  const count = async () => grid.evaluate(el =>
    getComputedStyle(el).gridTemplateColumns.split(" ").filter(track => parseFloat(track) > 0).length);
  const desktop = await count();
  expect(desktop).toBeGreaterThan(1);
  await expect(inspector.getByText(`Columns in this preview: ${desktop}`, { exact: true })).toBeVisible();
  const devices = page.getByRole("group", { name: "Canvas width" });
  await devices.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect.poll(count).toBe(1);
  await expect(inspector.getByText("Columns in this preview: 1", { exact: true })).toBeVisible();
  await expect(grid.getByRole("heading")).toHaveText(names);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(grid).toHaveCSS("--studiora-card-min", "200px");
  await expect(grid.getByRole("heading")).toHaveText(names);
});

test("offers the adaptive grid and its width entirely in French at laptop size", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto("/");
  await createProject(page, "Grille adaptative au clavier");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();
  await page.getByRole("tab", { name: "Conteneur", exact: true }).press("Enter");
  const command = page.locator('[data-command="container-add"]');
  if (!await command.isVisible()) {
    const group = page.getByRole("button", { name: "Conteneurs de mise en page", exact: true });
    if (!await group.isVisible()) await page.getByRole("button", { name: "Autres groupes", exact: true }).press("Enter");
    await group.press("Enter");
  }
  await command.press("Enter");
  const picker = page.getByRole("dialog", { name: "Ajouter un conteneur", exact: true });
  await picker.getByRole("button", { name: /Grille adaptative/ }).press("Enter");
  await expect(picker).toBeHidden();
  const width = page.getByRole("spinbutton", { name: "Largeur minimale des cartes (px)", exact: true });
  await expect(width).toHaveValue("240");
  await width.fill("220");
  await page.getByRole("button", { name: "Appliquer la largeur minimale", exact: true }).press("Enter");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  await expect(canvas.locator(".is-adaptive-grid")).toHaveCSS("--studiora-card-min", "220px");
});
