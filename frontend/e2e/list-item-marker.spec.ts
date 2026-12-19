import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { DNode, Doc } from "../src/studio/doc";

test("changes and resets one native list marker without changing text, links, nesting or numbering", async ({ page }) => {
  await page.setViewportSize({width:1560,height:960});
  await page.goto("/");
  await createProject(page,"One List Marker");
  const dir=new URL(page.url()).searchParams.get("studio");
  const call=async(id:number,...rest:unknown[])=>{
    const r=await page.request.post(`/call/${id}`,{data:[dir,...rest]});expect(r.ok()).toBe(true);return r.json();
  };
  const d:Doc=(await call(1548551897)).design;
  const home=d.pages?.find(p=>p.home);
  const nodes:DNode[]=[
    {type:"list",props:{anchor:"options-list",marker:"chevron",markerAlign:"optical"},children:[
      {type:"list-item",props:{text:"Standard support"}},
      {type:"list-item",props:{text:"Not included: express delivery details",rich:'Not included: <a href="#options-list">express delivery details</a>'},
        children:[{type:"list",props:{marker:"disc"},children:[{type:"list-item",props:{text:"Nested detail"}}]}]},
      {type:"list-item",props:{text:"Standard reporting"}},
    ]},
    {type:"list",props:{anchor:"native-order",ordered:"true",start:"9",reversed:"true"},children:[
      {type:"list-item",props:{text:"Ninth item"}},{type:"list-item",props:{text:"Eighth item"}},
    ]},
  ];
  const seed=await call(2022586983,{...d,pages:d.pages?.map(p=>p===home?{...p,nodes}:p)});
  expect(seed.saved).toBe(true);
  await page.reload();
  const canvas=page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const list=canvas.locator("#options-list");
  const items=list.locator(":scope > li");
  const item=items.nth(1);
  const outline=page.getByRole("complementary",{name:"Outline",exact:true});
  const inspector=page.getByRole("complementary",{name:"Inspector",exact:true});
  const field=inspector.getByRole("combobox",{name:"Item marker",exact:true});
  const select=async(i:number,itemIndex:number)=>{
    const path=`page:${home?.id}/${i}`;
    const row=outline.locator(`[data-outline-path="${path}"]`);
    await expect(row).toBeVisible(); // The deferred Structure pane must mount before the optional disclosure query.
    const disclosure=row.locator("xpath=../..").getByRole("button",{name:/^Expand /});
    if(await disclosure.count()) await disclosure.press("Enter");
    await outline.locator(`[data-outline-path="${path}/${itemIndex}"]`).press("Enter");
    await inspector.getByRole("tab",{name:"Layout",exact:true}).press("Enter");
  };
  await expect(items).toHaveCount(3);
  await select(0,1);
  await expect(field).toHaveValue("");
  await field.selectOption("cross");
  await expect(item).toHaveClass(/studiora-item-marker-cross/);
  await expect(items.nth(0)).not.toHaveClass(/studiora-item-marker-cross/);
  await expect(items.nth(2)).not.toHaveClass(/studiora-item-marker-cross/);
  await expect(item.getByRole("link",{name:"express delivery details"})).toHaveAttribute("href","#options-list");
  await expect(item.locator("ul > li")).toHaveText("Nested detail");
  await expect(canvas.locator("ol#native-order")).toHaveAttribute("start","9");
  await expect(canvas.locator("ol#native-order")).toHaveAttribute("reversed","");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  expect((await call(1548551897)).design.schema).toBe(5);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(item).not.toHaveClass(/studiora-item-marker-cross/);
  await page.getByRole("button",{name:"Redo",exact:true}).click();
  await expect(item).toHaveClass(/studiora-item-marker-cross/);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  await page.reload();
  await expect(item).toHaveClass(/studiora-item-marker-cross/);
  await select(0,1);
  await expect(field).toHaveValue("cross");
  await field.selectOption("");
  await expect(item).not.toHaveClass(/studiora-item-marker-cross/);
  await select(1,0);
  await expect(field).toHaveCount(0);
});
