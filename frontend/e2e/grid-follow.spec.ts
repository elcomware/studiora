import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { DNode, Doc, Props } from "../src/studio/doc";

function group(props: Props, ...children: DNode[]): DNode { return { type: "group", props, children }; }
function cell(props: Props, ...children: DNode[]): DNode { return group({ ...props, gridCell: "true" }, ...children); }
function paragraph(text: string): DNode { return { type: "paragraph", props: { text } }; }

test("a nested grid follows matching desktop columns and keeps its mobile layout after reopen", async ({ page }) => {
  await page.setViewportSize({ width: 1860, height: 980 });
  await page.goto("/");
  await createProject(page, "Follow Parent Columns Proof");
  const dir = new URL(page.url()).searchParams.get("studio");
  const call = async (id: number, ...args: unknown[]) => {
    const response = await page.request.post(`/call/${id}`, { data: [dir, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const before: Doc = (await call(1548551897)).design;
  const home = before.pages?.find(p => p.home);
  const parent = group({anchor:"grid-outer", layout:"grid", gridColumns:"3", gridRows:"1", columnGap:"12px"},
    cell({},paragraph("Lead panel")),
    cell({gridColumnSpan:"2"}, group({anchor:"grid-inner", layout:"grid", gridColumns:"2", gridRows:"1", columnGap:"34px", rowGap:"27px"},
      cell({},paragraph("Nested title")),cell({},paragraph("Nested price")))),
    cell({}));
  const seeded = await call(2022586983, {...before, pages: before.pages?.map(p=>p===home?{...p,nodes:[parent]}:p)});
  expect(seeded.saved).toBe(true);
  expect(seeded.design.schema).toBe(3);
  await page.reload();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const outer = canvas.locator("#grid-outer");
  const nested = canvas.locator("#grid-inner");
  const bridge = outer.locator(":scope > [data-grid-cell]").nth(1);
  const outline = page.getByRole("complementary",{name:"Outline",exact:true});
  const inspector = page.getByRole("complementary",{name:"Inspector",exact:true});
  const targetPath= `page:${home?.id}/0/1/0`;
  const selection=outline.locator(`[data-outline-path="${targetPath}"]`);
  const activate = async () => {
    for(const path of [`page:${home?.id}/0`,`page:${home?.id}/0/1`]){
      const row=outline.locator(`[data-outline-path="${path}"]`);
      // Selecting the next child is separate from expanding this branch.
      const item = row.locator("xpath=../..");
      const expand=item.getByRole("button",{name:/^Expand /});
      if(await expand.count()) await expand.first().press("Enter");
    }
    await selection.press("Enter");
    await inspector.getByRole("tab",{name:"Layout",exact:true}).press("Enter");
  };
  await expect(nested.getByText("Nested title",{exact:true})).toBeVisible();
  await activate();
  const follow=inspector.getByRole("checkbox",{name:"Follow parent columns",exact:true});
  await expect(follow).not.toBeChecked();
  await expect(nested).toHaveCSS("column-gap","34px");
  await follow.press("Space");
  await expect(follow).toBeChecked();
  await expect(bridge).toHaveAttribute("data-grid-column-bridge","");
  await expect.poll(() => nested.evaluate(el => getComputedStyle(el).gridTemplateColumns)).toContain("subgrid");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  const saved: Doc = (await call(1548551897)).design;
  expect(saved.schema).toBe(4);
  expect(saved.revision).toBe(seeded.design.revision+1);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(bridge).not.toHaveAttribute("data-grid-column-bridge");
  await expect(follow).not.toBeChecked();
  await page.getByRole("button",{name:"Redo",exact:true}).click();
  await expect(bridge).toHaveAttribute("data-grid-column-bridge","");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  await page.reload();
  await expect(bridge).toHaveAttribute("data-grid-column-bridge","");
  await activate();
  await expect(follow).toBeChecked();
  await page.locator(".device-tabs").getByRole("button",{name:"Mobile",exact:true}).click();
  await expect(nested).toHaveCSS("column-gap","34px");
  await expect(nested).toHaveCSS("row-gap","27px");
  const y = await nested.locator(":scope > [data-grid-cell]").evaluateAll(xs=>xs.map(x=>x.getBoundingClientRect().top));
  expect(y[1]).toBeGreaterThan(y[0]);
});
