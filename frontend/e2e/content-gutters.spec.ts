import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

test("sets responsive page gutters in canvas and export without insetting a full-width block", async ({ page, context }) => {
  await page.goto("/");
  await createProject(page, "Readable gutters");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  design.pages.find(node => node.id === "about")!.nodes = [
    {type: "paragraph", props: {text: "Readable paragraph", anchor: "gutter-prose"}},
    {type: "contact-form", props: {anchor: "gutter-form"}},
    {type: "group", props: {layout: "constrained", containerWidth: "content", paddingX: "30px", anchor: "gutter-authored"},
     children: [{type: "paragraph", props: {text: "No duplicate gutter", anchor: "gutter-child"}}]},
    {type: "group", props: {layout: "constrained", containerWidth: "full", anchor: "gutter-full"},
     children: [{type: "paragraph", props: {text: "Full bleed"}}]},
  ];
  const saved = await call("SaveDesign", project, design);
  expect(saved.issues).toEqual([]);
  expect(saved.saved).toBe(true);
  await page.reload();
  await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: "About", exact: true }).click();
  const frame = page.frameLocator("iframe.canvas");
  const assertGutter = async (root: typeof frame | typeof page, expected: number) => {
    await expect(root.locator("#gutter-prose")).toHaveCSS("padding-left", `${expected}px`);
    await expect(root.locator("#gutter-form")).toHaveCSS("padding-right", `${expected}px`);
    await expect(root.locator("#gutter-authored")).toHaveCSS("padding-left", "30px");
    await expect(root.locator("#gutter-child")).toHaveCSS("padding-left", "0px");
    const full = await root.locator("#gutter-full").evaluate(el => {
      const r = el.getBoundingClientRect();
      return [r.left, r.right, el.ownerDocument.documentElement.clientWidth];
    });
    expect(full[0]).toBeCloseTo(0, 0);
    expect(full[1]).toBeCloseTo(full[2], 0);
  };
  for (const [device, padding] of [["Mobile", 16], ["Tablet", 24]] as const) {
    await page.getByRole("group", { name: "Canvas width" }).getByRole("button", { name: device, exact: true }).click();
    await assertGutter(frame, padding);
  }
  const result = await call("ExportAs", project, "html");
  expect(result.artifacts).toHaveLength(1);
  const visitor = await context.newPage();
  await visitor.setViewportSize({ width: 390, height: 840 });
  await visitor.goto("/__e2e__/gutters/about/");
  await assertGutter(visitor, 16);
  await visitor.setViewportSize({ width: 820, height: 840 });
  await assertGutter(visitor, 24);
});
