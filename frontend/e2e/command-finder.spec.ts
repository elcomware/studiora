import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("ranks exact ribbon commands and requires intentional selection of a typo suggestion", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Finder acceptance proof");
  const dir = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const key = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${key}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design } = await call("LoadWorkspace", dir);
  const home = design.pages.find(p => p.home);
  const bulk = Array.from({ length: 997 }, (_, i) => ({ id: "finder-bulk-"+i, title: "Synthetic section "+i,
    slug: "finder-bulk-"+i, status: "draft", nodes: [] }));
  const pages = design.pages;
  pages[1].title = "Unique parent workshop notice";
  home.nodes.push({ type: "paragraph", props: { text: "Unmistakable caption zebra habitat" } });
  design.pages = [...pages, ...bulk];
  const saved = await call("SaveDesign", dir, design);
  expect(saved.saved).toBe(true);
  await page.reload();
  await expect(page.frameLocator("iframe.canvas").getByText("Unmistakable caption zebra habitat")).toBeVisible();
  const dlg = page.getByRole("dialog", { name: "Find a command" });
  const input = dlg.getByRole("searchbox");
  const ms = [];
  for (let n=0;n<6;n++) {
    const result = await page.evaluate(async () => {
      const t = performance.now();
      window.dispatchEvent(new KeyboardEvent("keydown",{key:"k",ctrlKey:true,bubbles:true,cancelable:true}));
      for (;;) {
        await new Promise(requestAnimationFrame);
        if (document.activeElement?.matches(".cmd-search input")) return performance.now()-t;
        if (performance.now()-t > 1500) return -1;
      }
    });
    expect(result).toBeGreaterThanOrEqual(0);
    ms.push(result);
    if (n<5) await input.press("Escape");
  }
  await input.fill("site colours");
  await expect(dlg.getByRole("option",{name:/^Site colours/})).toHaveCount(1);
  await input.fill("layout columns");
  await expect(dlg.getByRole("option").first()).toHaveText(/Layout columns.+Control/);
  await input.fill("siet colours");
  const candidate = dlg.getByRole("option", { name: /^Site colours/ });
  await expect(candidate).toHaveCount(1);
  await expect(candidate).toHaveAttribute("aria-selected", "false");
  await input.press("Enter");
  await expect(dlg).toBeVisible();
  await input.press("ArrowDown");
  await expect(candidate).toHaveAttribute("aria-selected", "true");
  await input.press("Enter");
  await expect(page.getByRole("dialog", { name: "Site colours" })).toBeVisible();
  console.log("Finder key-to-focus ms across six openings in a saved 1000-page project:", ms);
});
