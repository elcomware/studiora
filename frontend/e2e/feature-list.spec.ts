import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { DNode, Doc } from "../src/studio/doc";

test("publishes named feature states without adding them to the authored text", async ({page})=>{
  await page.setViewportSize({width:1560,height:950});
  await page.goto("/");
  await createProject(page,"Feature Availability");
  const dir=new URL(page.url()).searchParams.get("studio");
  const call=async(id:number,...rest:unknown[])=>{
    const r=await page.request.post(`/call/${id}`,{data:[dir,...rest]});expect(r.ok()).toBe(true);return r.json();
  };
  const d:Doc=(await call(1548551897)).design, home=d.pages?.find(p=>p.home);
  const nodes:DNode[]=[{type:"list",props:{anchor:"features",marker:"check"},children:[
    {type:"list-item",props:{text:"Assistance"}},
    {type:"list-item",props:{text:"Livraison express",rich:'Livraison <a href="#features">express</a>'},
      children:[{type:"list",children:[{type:"list-item",props:{text:"Détail imbriqué"}}]}]},
    {type:"list-item",props:{text:"Sauvegarde"}},
  ]}];
  const seed=await call(2022586983,{...d,site:{...d.site,language:"fr"},pages:d.pages?.map(p=>p===home?{...p,nodes}:p)});
  expect(seed.saved).toBe(true);
  await page.reload();
  const canvas=page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const outline=page.getByRole("complementary",{name:"Outline",exact:true});
  const inspect=page.getByRole("complementary",{name:"Inspector",exact:true});
  const layout=inspect.getByRole("tab",{name:"Layout",exact:true});
  const path=`page:${home?.id}/0`;
  const row=outline.locator(`[data-outline-path="${path}"]`);
  const select=async(index:number)=>{
    const expand=row.locator("xpath=../..").getByRole("button",{name:/^Expand /});
    if(await expand.count())await expand.press("Enter");
    await outline.locator(`[data-outline-path="${path}/${index}"]`).press("Enter");
    await layout.press("Enter");
  };
  const item=canvas.locator("#features > li");
  await expect(item).toHaveCount(3);
  await row.press("Enter");await layout.press("Enter");
  const enable=inspect.getByRole("checkbox",{name:"Feature comparison",exact:true});
  await enable.press("Space");await expect(enable).toBeChecked();
  const state=inspect.getByRole("combobox",{name:"Availability",exact:true});
  for (const [i,label,value] of [[0,"Inclus","included"],[1,"Non inclus","excluded"],[2,"Partiellement inclus","partial"]] as const) {
    await select(i);await state.selectOption(value);
    await expect(item.nth(i).locator(":scope > strong")).toHaveText(label);
    await expect(item.nth(i)).toHaveClass(new RegExp("studiora-feature-state-"+value));
  }
  await expect(item.nth(1).getByRole("link",{name:"express",exact:true})).toHaveAttribute("href","#features");
  await expect(item.nth(1).locator("ul > li")).toHaveText("Détail imbriqué");
  await expect(item.nth(0).locator("[data-studiora-list-copy]")).toHaveText("Assistance");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  const saved=(await call(1548551897)).design;
  expect(saved.schema).toBe(6);
  expect(saved.pages.find((p:{id:string})=>p.id===home?.id).nodes[0].children.map((x:DNode)=>x.props?.text)).toEqual(["Assistance","Livraison express","Sauvegarde"]);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(item.nth(2).locator(":scope > strong")).toHaveCount(0);
  await page.getByRole("button",{name:"Redo",exact:true}).click();
  await expect(item.nth(2).locator(":scope > strong")).toHaveText("Partiellement inclus");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  await page.reload();
  await expect(item.nth(1).locator(":scope > strong")).toHaveText("Non inclus");
  await select(1);await expect(state).toHaveValue("excluded");
  await row.press("Enter");await layout.press("Enter");
  await enable.press("Space");await expect(item.locator(":scope > strong")).toHaveCount(0);
  await select(1);await expect(state).toHaveValue("excluded");
});
