import { expect, test, type Page } from "@playwright/test";
import type { Doc } from "../src/studio/doc";
import { createProject } from "./fixtures/create-project";

const labels = ["Our news", "Volunteer programme", "Calendar", "Our Board", "Read more from the collection", "Library", "Get in touch"];
const call = async (page: Page, method: string, data: unknown[]) => {
  const id = [...`studiora/internal/presentation/desktop.API.${method}`]
    .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const response = await page.request.post(`/call/${id}`, { data });
  expect(response.ok()).toBe(true);
  return response.json();
};

test("uses inline separators without wrapping extra marks and preserves the native list", async ({ page, browser, browserName, baseURL }) => {
  await page.setViewportSize({ width: 1800, height: 960 });
  await page.goto("/");
  await createProject(page, "Inline list separators");
  const id = new URL(page.url()).searchParams.get("studio");
  const { design }: { design: Doc } = await call(page, "LoadWorkspace", [id]);
  design.pages.find(p => p.id === "home")!.nodes = [{
    type: "list", props: { anchor: "inline-reading", marker: "chevron", markerAlign: "optical", listColumns: "2" },
    children: labels.map(text => ({ type: "list-item", props: { text, rich: `<a href="#inline-reading">${text}</a>` } })),
  }];
  expect((await call(page, "SaveDesign", [id, design])).saved).toBe(true);
  await page.reload();
  const canvas = page.frameLocator("iframe.canvas");
  const list = canvas.locator("#inline-reading");
  await expect(list).toHaveClass(/studiora-list-columns-2/);
  await list.evaluate(node => (node as HTMLElement).click());
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  const separator = inspector.getByLabel("Inline list separator", { exact: true });
  await expect(separator).toHaveValue("");
  for (const choice of ["dot", "bar", "slash"]) {
    await separator.selectOption(choice);
    await expect(list).toHaveClass(new RegExp(`studiora-list-inline-${choice}`));
    await expect(list).not.toHaveClass(/studiora-marker-optical|studiora-list-columns-2/);
  }
  const undo = page.getByRole("button", { name: "Undo", exact: true }).first();
  await undo.press("Enter");
  await expect(list).toHaveClass(/studiora-list-inline-bar/);
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  const numbering = inspector.getByLabel("Numbered", { exact: true });
  await numbering.selectOption("true");
  await expect(canvas.locator("ol#inline-reading")).toHaveClass(/studiora-list-columns-2/);
  await expect(list).not.toHaveClass(/studiora-list-inline/);
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await expect(inspector.getByText("Inline separators are for flat bulleted lists.", { exact: true })).toBeVisible();
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await numbering.selectOption("");
  await expect(canvas.locator("ul#inline-reading")).toHaveClass(/studiora-list-inline-bar/);
  await expect(list.getByRole("link")).toHaveText(labels);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(list).toHaveClass(/studiora-list-inline-bar/);
  expect((await call(page, "ExportAs", [id, "html"])).artifacts).toHaveLength(1);

  const guest = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 1300, height: 900 } });
  try {
    const visit = await guest.newPage();
    await visit.goto("/__e2e__/inline-list/");
    const native = visit.getByRole("list").and(visit.locator("ul#inline-reading"));
    await expect(native.getByRole("listitem")).toHaveText(labels);
    await visit.evaluate(() => {
      const style = document.createElement("style");
      style.textContent = "#inline-reading > li+li::before { background:#ff00ff }";
      document.head.append(style);
    });
    for (const direction of ["ltr", "rtl"]) {
      for (const width of [880, 330, 185]) {
        await native.evaluate((el, sizing) => { el.dir = sizing.direction; el.style.inlineSize = `${sizing.width}px`; }, { direction, width });
        const positions = await native.evaluate(el => {
          const b = el.getBoundingClientRect();
          return [...el.children].map(child => {
            const r = child.getBoundingClientRect();
            return { left: r.left - b.left, right: r.right - b.left, y: Math.round(r.top - b.top) };
          });
        });
        const rows = new Set(positions.map(p => p.y));
        if (width === 880) expect(rows.size).toBeLessThan(labels.length);
        if (width < 400) expect(rows.size).toBeGreaterThan(1);
        const png = await native.screenshot({ scale: "css" });
        const marks = await visit.evaluate(async ({ data, positions, direction }) => {
          const src = await createImageBitmap(new Blob([Uint8Array.from(data)], { type: "image/png" }));
          const c = document.createElement("canvas");
          c.width = src.width; c.height = src.height; const ctx = c.getContext("2d")!;
          ctx.drawImage(src, 0, 0); src.close();
          const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
          return positions.map(p => {
            const x = Math.round(direction === "rtl" ? p.right + 12 : p.left - 12);
            let painted = 0;
            for (let y = p.y + 3; y < p.y + 19; y++) for (let px = x - 4; px <= x + 4; px++) {
              if (px < 0 || px >= c.width || y < 0 || y >= c.height) continue;
              const at = (y * c.width + px) * 4;
              if (rgba[at] > 180 && rgba[at + 1] < 125 && rgba[at + 2] > 180) painted++;
            }
            return painted > 2;
          });
        }, { data: [...png], positions, direction });
        const seen = new Set<number>();
        expect(marks).toEqual(positions.map(p => { const inside = seen.has(p.y); seen.add(p.y); return inside; }));
      }
    }
    const links = native.getByRole("link");
    await links.first().focus();
    for (let i = 1; i < labels.length; i++) {
      await visit.keyboard.press("Tab");
      await expect(links.nth(i)).toBeFocused();
    }
    if (browserName === "chromium") {
      await visit.emulateMedia({ forcedColors: "active" });
      expect(await native.locator(":scope > li").nth(1).evaluate(el => getComputedStyle(el, "::before").forcedColorAdjust)).toBe("none");
    }
  } finally { await guest.close(); }
});
