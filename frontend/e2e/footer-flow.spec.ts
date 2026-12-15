import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

test("keeps the shared footer at the bottom of short pages without pinning long pages", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Footer flow");
  const frame = page.frameLocator("iframe.canvas");
  const outline = page.getByRole("complementary", { name: "Outline" });
  const footer = frame.locator("footer");
  const measure = () => footer.evaluate((f) => {
    const d = f.ownerDocument;
    const w = d.defaultView!;
    return {
      gap: Math.round(d.documentElement.clientHeight - f.getBoundingClientRect().bottom),
      overflow: d.documentElement.scrollHeight - d.documentElement.clientHeight,
      position: w.getComputedStyle(f).position,
      footerAfterMain: !!d.querySelector("main")?.compareDocumentPosition(f) &&
        Boolean(d.querySelector("main")!.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING),
    };
  });
  await outline.getByRole("button", { name: "About", exact: true }).click();
  await expect(frame.getByRole("heading", { name: "About", exact: true })).toBeVisible();
  for (const device of ["Desktop", "Tablet", "Mobile"]) {
    await page.getByRole("group", { name: "Canvas width" }).getByRole("button", { name: device, exact: true }).click();
    await expect.poll(async () => Math.abs((await measure()).gap)).toBeLessThanOrEqual(1);
    expect((await measure()).footerAfterMain).toBe(true);
  }

  // Add enough normal content to force scrolling. The footer must not
  // overlay the canvas or stay visible at its initial lower edge.
  const first = frame.getByText("Tell your story.", { exact: true });
  await first.click();
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  for (let i = 0; i < 12; i++) {
    await page.getByRole("button", { name: "Add Paragraph", exact: true }).click();
  }
  await expect.poll(async () => (await measure()).overflow).toBeGreaterThan(40);
  const result = await measure();
  expect(["fixed", "sticky"]).not.toContain(result.position);
  expect(result.footerAfterMain).toBe(true);
});

test("removing and re-adding a shared footer reference restores bottom alignment", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Footer replacement");
  const project = new URL(page.url()).searchParams.get("studio");
  expect(project).toBeTruthy();
  // Use the same real save binding as the editor. Replace the actual footer
  // reference, not just a block inside it, to cover an empty/removed region.
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  const tpl = design.templates.find(({ id }) => id === "page")!;
  const index = tpl.nodes.findIndex((n) => n.type === "part" && n.props?.ref === "footer");
  expect(index).toBeGreaterThanOrEqual(0);
  const [reference] = tpl.nodes.splice(index, 1);
  const removed = await call("SaveDesign", project, design);
  expect(removed.saved).toBe(true);

  const canvas = page.frameLocator("iframe.canvas");
  const showAbout = async () => {
    await page.reload();
    await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: "About", exact: true }).click();
    await expect(canvas.getByRole("heading", { name: "About", exact: true })).toBeVisible();
  };
  await showAbout();
  await expect(canvas.locator("footer")).toHaveCount(0);
  const fresh: Doc = removed.design;
  fresh.templates.find(({ id }) => id === "page")!.nodes.splice(index, 0, reference);
  expect((await call("SaveDesign", project, fresh)).saved).toBe(true);
  await showAbout();
  await expect.poll(() => canvas.locator("footer").evaluate((f) =>
    Math.abs(f.ownerDocument.documentElement.clientHeight - f.getBoundingClientRect().bottom),
  )).toBeLessThanOrEqual(1);
});
