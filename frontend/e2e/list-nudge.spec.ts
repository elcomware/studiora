import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc, DNode } from "../src/studio/doc";

test("moves an outline list item with Alt arrows and real dragging without losing its nested link", async ({page,browser,baseURL})=>{
  await page.setViewportSize({width:1540,height:940});
  await page.goto("/");
  await createProject(page,"Native list nudge");
  const id=new URL(page.url()).searchParams.get("studio");
  const call=async(method:string,...args:unknown[])=>{
    const key=[...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
    const r=await page.request.post(`/call/${key}`,{data:[id,...args]});expect(r.ok()).toBe(true);return r.json();
  };
  const doc:Doc=(await call("LoadWorkspace")).design, home=doc.pages!.find(p=>p.home)!;
  const list:DNode={type:"list",props:{anchor:"nudge",ordered:"true",start:"9",reversed:"true"},children:[
    {type:"list-item",props:{text:"Alpha"}},
    {type:"list-item",props:{text:"Bravo"},children:[{type:"list",children:[
      {type:"list-item",props:{text:"Nested link",rich:'<a href="#nudge">Nested link</a>'}},
    ]}]},
    {type:"list-item",props:{text:"Charlie"}},
  ]};
  const saved=await call("SaveDesign",{...doc,pages:doc.pages!.map(p=>p===home?{...p,nodes:[list]}:p)});
  expect(saved.issues).toEqual([]);expect(saved.saved).toBe(true);
  await page.reload();
  const outline=page.locator(".editor-page-structure");
  const listLine=outline.locator(".outline-node-line").filter({has:page.locator(`[data-outline-path="page:${home.id}/0"]`)});
  const expand=listLine.locator("button[aria-expanded]");
  if(await expand.getAttribute("aria-expanded")==="false") await expand.press("Enter");
  const bravo=outline.getByRole("button",{name:"List item: Bravo",exact:true});
  const alpha=outline.getByRole("button",{name:"List item: Alpha",exact:true});
  const selectLast=outline.getByRole("button",{name:"List item: Charlie",exact:true});
  const frame=page.frameLocator("iframe.canvas:not(.template-preview-frame)"), native=frame.locator("ol#nudge");
  const labels=native.locator(":scope > li > [data-studiora-list-copy]");
  await expect(labels).toHaveText(["Alpha","Bravo","Charlie"]);
  await bravo.press("Alt+ArrowUp");
  await expect(labels).toHaveText(["Bravo","Alpha","Charlie"],{timeout:5000});
  await expect(bravo).toHaveAttribute("aria-current","true");
  await expect(bravo).toBeFocused();
  await bravo.press("Alt+ArrowUp");
  await expect(labels).toHaveText(["Bravo","Alpha","Charlie"]);
  const filter=outline.getByRole("searchbox").first();
  await filter.press("Alt+ArrowDown");
  await expect(labels).toHaveText(["Bravo","Alpha","Charlie"]);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(labels).toHaveText(["Alpha","Bravo","Charlie"]);
  await page.getByRole("button",{name:"Redo",exact:true}).click();
  await expect(labels).toHaveText(["Bravo","Alpha","Charlie"]);
  await bravo.press("Alt+ArrowDown");
  await expect(labels).toHaveText(["Alpha","Bravo","Charlie"]);
  await expect(bravo).toBeFocused();
  await filter.fill("Bravo");
  await bravo.press("Alt+ArrowUp");
  await expect(labels).toHaveText(["Bravo","Alpha","Charlie"]);
  await expect(bravo).toBeFocused();
  await filter.press("Escape");
  await bravo.press("Alt+ArrowDown");
  await expect(labels).toHaveText(["Alpha","Bravo","Charlie"]);
  await selectLast.press("Enter");
  const drag=outline.getByRole("button",{name:"Move to…"});
  const target=alpha.locator("xpath=../..");
  await expect(target).toBeVisible();
  const a=(await drag.boundingBox())!, b=(await target.boundingBox())!;
  await page.mouse.move(a.x+a.width/2,a.y+a.height/2);
  await page.mouse.down();
  await page.mouse.move(a.x+a.width/2+12,a.y+a.height/2+2,{steps:4});
  await page.mouse.move(b.x+b.width/2,b.y+b.height*.18,{steps:18});
  await page.mouse.move(b.x+b.width/2+1,b.y+b.height*.18+1);
  await page.mouse.up();
  await expect(labels).toHaveText(["Charlie","Alpha","Bravo"]);
  await expect(native.getByRole("link",{name:"Nested link"})).toHaveAttribute("href","#nudge");
  await expect(native).toHaveAttribute("start","9");await expect(native).toHaveAttribute("reversed","");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  await page.reload();
  await expect(labels).toHaveText(["Charlie","Alpha","Bravo"]);
  expect((await call("ExportAs","html")).artifacts).toHaveLength(1);
  const visitor=await browser.newContext({baseURL,javaScriptEnabled:false});
  try {
    const guest=await visitor.newPage();
    await guest.goto("/__e2e__/nudged-list/");
    const ordered=guest.locator("ol#nudge");
    expect(await ordered.locator(":scope > li").evaluateAll(xs=>xs.map(i=>i.firstChild?.textContent?.trim())))
      .toEqual(["Charlie","Alpha","Bravo"]);
    await expect(ordered).toHaveAttribute("start","9");await expect(ordered).toHaveAttribute("reversed","");
    await expect(ordered.getByRole("link",{name:"Nested link"})).toHaveAttribute("href","#nudge");
  }finally{await visitor.close();}
});
