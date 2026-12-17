import { expect, test, type Locator } from "@playwright/test";
import type { DNode, Doc } from "../src/studio/doc";
import { createProject } from "./fixtures/create-project";

const flow = (items: Locator) => items.evaluateAll(nodes => {
  const x = nodes.map(n => Math.round(n.getBoundingClientRect().x));
  return { columns: new Set(x).size, unbroken: nodes.every(n => n.getClientRects().length === 1) };
});

test("balances native list columns and preserves nested reading order on phones", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1800, height: 950 });
  await page.goto("/");
  await createProject(page, "Balanced native lists");
  const id = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const key = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${key}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", id);
  design.site = { ...design.site, language: "ar", direction: "rtl" };
  design.tokens = { ...design.tokens, contentWidth: "1000px", wideWidth: "1120px" };
  const link = (label: string): DNode => ({ type: "list-item", props: { text: label, rich: `<a href="#native-flow">${label}</a>` } });
  const labels = Array.from({ length: 12 }, (_, i) => i === 4
    ? "Entry five is a longer linked label that wraps and retains its nested reference" : `Entry ${i + 1}`);
  const children = labels.map(link);
  children[4].children = [{ type: "list", children: [link("Nested reference")] }];
  design.pages.find(p => p.id === "home")!.nodes = [{
    type: "list", props: { ordered: "true", reversed: "true", start: "24", anchor: "native-flow", markerScale: "large" }, children,
  }];
  const saved = await call("SaveDesign", id, design);
  expect(saved.saved).toBe(true);
  expect(saved.issues).toEqual([]);
  await page.reload();
  const canvas = page.frameLocator("iframe.canvas");
  const list = canvas.locator("ol#native-flow");
  const direct = list.locator(":scope > li");
  await expect(direct).toHaveCount(12);
  await list.evaluate(node => (node as HTMLElement).click());
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  const choice = inspector.getByLabel("List columns", { exact: true });
  await expect(choice).toHaveValue("");
  for (const n of [2, 3, 4]) {
    await choice.selectOption(String(n));
    await expect(list).toHaveClass(new RegExp(`studiora-list-columns-${n}`));
    await expect.poll(() => flow(direct)).toEqual({ columns: n, unbroken: true });
  }
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(list).toHaveClass(/studiora-list-columns-3/);
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect(list).toHaveClass(/studiora-list-columns-4/);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(list).toHaveClass(/studiora-list-columns-4/);
  await list.evaluate(node => (node as HTMLElement).click());
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();
  await page.getByRole("complementary", { name: "Inspecteur" }).getByRole("tab", { name: "Disposition", exact: true }).click();
  await expect(page.getByLabel("Colonnes de la liste", { exact: true })).toHaveValue("4");
  const exported = await call("ExportAs", id, "html");
  expect(exported.artifacts).toHaveLength(1);
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 1300, height: 900 } });
  try {
    const visit = await context.newPage();
    await visit.goto("/__e2e__/list-columns/");
    const native = visit.locator("ol#native-flow");
    const items = native.locator(":scope > li");
    await expect(visit.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(visit.locator("html")).toHaveAttribute("lang", "ar");
    await expect(native).toHaveAttribute("start", "24");
    await expect(native).toHaveAttribute("reversed", "");
    await expect(native).toHaveClass(/studiora-marker-size-large/);
    await expect(native.locator("li > ul > li")).toHaveText("Nested reference");
    await expect(native.locator("[data-studiora-list-copy], [contenteditable]")).toHaveCount(0);
    const order = [...labels.slice(0, 5), "Nested reference", ...labels.slice(5)];
    const links = native.getByRole("link");
    await expect(links).toHaveText(order);
    await expect.poll(() => flow(items)).toEqual({ columns: 4, unbroken: true });
    await expect.poll(() => items.evaluateAll(nodes => nodes[0].getBoundingClientRect().x > nodes.at(-1)!.getBoundingClientRect().x)).toBe(true);
    await links.first().focus();
    for (let i = 1; i < order.length; i++) {
      await visit.keyboard.press("Tab");
      await expect(links.nth(i)).toBeFocused();
    }
    await visit.setViewportSize({ width: 630, height: 850 });
    await expect.poll(() => flow(items)).toEqual({ columns: 2, unbroken: true });
    await visit.setViewportSize({ width: 430, height: 850 });
    await expect.poll(() => flow(items)).toEqual({ columns: 1, unbroken: true });
    await expect(links).toHaveText(order);
  } finally { await context.close(); }
});
