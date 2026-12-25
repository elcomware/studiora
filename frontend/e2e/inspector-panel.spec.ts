import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { DNode } from "../src/studio/doc";

test("the inspector is dragged wider, keeps its width and lays settings side by side", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await createProject(page, "Wide inspector");
  await page.locator("iframe.canvas").contentFrame().getByRole("heading", { name: "What we do" }).click();
  const inspector = page.locator(".inspector");
  await inspector.getByRole("tab", { name: "Appearance" }).click();
  const text = inspector.locator("details.property-section").filter({ has: page.locator("#st-textTransform") });
  if (await text.getAttribute("open") === null) await text.locator("summary").click();
  const handle = page.getByRole("separator", { name: "Resize the inspector" });
  const width = () => inspector.evaluate((el) => Math.round(el.getBoundingClientRect().width));
  const top = async (id: string) => Math.round((await inspector.locator(id).boundingBox())!.y);
  expect(await width()).toBe(300);
  expect(await top("#st-textDecoration")).toBeGreaterThan(await top("#st-textTransform"));

  const grip = (await handle.boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 200);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 - 220, grip.y + 200, { steps: 6 });
  await page.mouse.up();
  expect(await width()).toBe(520);
  expect(await top("#st-textDecoration")).toBe(await top("#st-textTransform"));
  expect(await inspector.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

  // The keyboard moves the same edge, within its limits.
  await expect(handle).toBeFocused();
  await handle.press("ArrowRight");
  expect(await width()).toBe(500);
  await handle.press("Home");
  expect(await width()).toBe(280);
  await handle.press("End");
  expect(await width()).toBe(640);
  await handle.press("ArrowRight");

  await page.reload();
  await expect(handle).toHaveAttribute("aria-valuenow", "620");
  expect(await width()).toBe(620);
  // A small window keeps room for the canvas and gives the width back later.
  await page.setViewportSize({ width: 1000, height: 900 });
  expect(await width()).toBe(450);
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await width()).toBe(620);
  await handle.dblclick();
  expect(await width()).toBe(300);
  await page.getByRole("button", { name: "Fold the inspector" }).click();
  await expect(handle).toHaveCount(0);
});

test("checkboxes stay beside their labels at every inspector width", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await createProject(page, "Inspector checkboxes");
  const dir = new URL(page.url()).searchParams.get("studio");
  const call = async (id: number, ...args: unknown[]) => (await page.request.post(`/call/${id}`, { data: [dir, ...args] })).json();
  const { design } = await call(1548551897);
  const words = (text: string): DNode => ({ type: "paragraph", props: { text } });
  const stack = (): DNode => ({ type: "group", props: { layout: "stack" }, children: [words("One"), words("Two")] });
  const column = (): DNode => ({ type: "column", children: [words("Column")] });
  const nodes: DNode[] = [
    stack(),
    { type: "group", props: { layout: "grid", gridColumns: "2", gridRows: "1" }, children: [0, 1].map(() => ({ type: "group", props: { gridCell: "true" }, children: [words("Cell")] })) },
    { type: "columns", children: [column(), column()] },
    { type: "list", children: [{ type: "list-item", props: { text: "Item" } }] },
    { type: "published-page-list", props: { pageListLimit: "6" } },
    { type: "download-list" },
    { type: "button", props: { text: "Send" } },
  ];
  const home = design.pages.find((entry: { home?: boolean }) => entry.home);
  home.nodes = nodes;
  const seeded = await call(2022586983, design);
  expect(seeded.saved, JSON.stringify(seeded.issues)).toBe(true);
  await page.reload();

  const inspector = page.locator(".inspector");
  const handle = page.getByRole("separator", { name: "Resize the inspector" });
  const found = new Set<string>();
  for (let index = 0; index < nodes.length; index++) {
    await page.locator(`[data-outline-path="page:${home.id}/${index}"]`).first().click();
    for (const tab of await inspector.locator("[data-inspector-tab]").all()) {
      await tab.click();
      await inspector.locator("details").evaluateAll(all => all.forEach(fold => { (fold as HTMLDetailsElement).open = true; }));
      for (const key of ["Home", "End"]) {
        await handle.press(key);
        const checks = await inspector.locator('label:has(input[type="checkbox"]):visible').evaluateAll(labels => labels.map(label => {
          const input = label.querySelector("input")!;
          const box = input.getBoundingClientRect();
          const range = document.createRange();
          const covered = [...label.childNodes].filter(node => node.textContent?.trim()).some(node => {
            range.selectNodeContents(node);
            return [...range.getClientRects()].some(text => text.width > 1 && text.left < box.right && text.right > box.left && text.top < box.bottom && text.bottom > box.top);
          });
          return { name: label.textContent!.trim(), size: Math.round(box.width), covered,
            // Chromium shrinks a stretched checkbox here; the Linux window draws it over the label.
            stretched: String(input.computedStyleMap().get("width")) === "100%" };
        }));
        for (const check of checks) {
          found.add(check.name);
          expect(check, `${check.name} (${key})`).toEqual({ name: check.name, size: expect.any(Number), covered: false, stretched: false });
          expect(check.size, `${check.name} (${key})`).toBeLessThanOrEqual(20);
        }
      }
    }
  }
  expect([...found]).toEqual(expect.arrayContaining(["Mobile", "Tablet", "Desktop", "Include the home page"]));
});
