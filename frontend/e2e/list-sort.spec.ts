import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc, DNode } from "../src/studio/doc";

test("sorts only the direct entries of a native list and keeps the selected item and nested link", async ({page,browser,baseURL})=>{
  await page.setViewportSize({width:1560,height:960});
  await page.goto("/");
  await createProject(page,"Native list order proof");
  const id=new URL(page.url()).searchParams.get("studio");
  const call=async(method:string,...args:unknown[])=>{
    const key=[...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
    const r=await page.request.post(`/call/${key}`,{data:[id,...args]});
    expect(r.ok()).toBe(true);return r.json();
  };
  const doc:Doc=(await call("LoadWorkspace")).design, home=doc.pages!.find(p=>p.home)!;
  const node:DNode={type:"list",props:{anchor:"sort-proof",ordered:"true",start:"9",reversed:"true"},children:[
    {type:"list-item",props:{text:"Zèbre"},children:[{type:"list",children:[
      {type:"list-item",props:{text:"Zebra nested link",rich:'<a href="#sort-proof">Zebra nested link</a>'}},
      {type:"list-item",props:{text:"Aardvark nested"}},
    ]}]},
    {type:"list-item",props:{text:"Guide 10",rich:"<strong>Guide 10</strong>"}},
    {type:"list-item",props:{text:"Guide 2"}},
    {type:"list-item",props:{text:"École"}},
  ]};
  const stored=await call("SaveDesign",{...doc,site:{...doc.site,language:"fr"},pages:doc.pages!.map(p=>p===home?{...p,nodes:[node]}:p)});
  expect(stored.saved).toBe(true);expect(stored.issues).toEqual([]);
  const before=(await call("LoadWorkspace")).design;
  await page.reload();
  const outline=page.getByRole("complementary",{name:"Outline"});
  const inspector=page.getByRole("complementary",{name:"Inspector"});
  const frame=page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const list=frame.locator("ol#sort-proof");
  const labels=list.locator(":scope > li > [data-studiora-list-copy]");
  const choose=async()=>{
    const line=outline.locator(".outline-node-line").filter({has:page.locator(`[data-outline-path="page:${home.id}/0"]`)});
    const expand=line.locator("button[aria-expanded]");
    if (await expand.getAttribute("aria-expanded")==="false") await expand.press("Enter");
    await outline.getByRole("button",{name:"List item: Zèbre",exact:true}).press("Enter");
    await inspector.getByRole("tab",{name:"Content",exact:true}).click();
    await inspector.getByRole("button",{name:"Sort list A to Z…",exact:true}).press("Enter");
  };
  const dialog=page.getByRole("dialog",{name:"Sort list A to Z",exact:true});
  await expect(labels).toHaveText(["Zèbre","Guide 10","Guide 2","École"]);
  await choose();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("list",{name:"Order after sorting"}).getByRole("listitem")).toHaveText(["École","Guide 2","Guide 10","Zèbre"]);
  await expect(labels).toHaveText(["Zèbre","Guide 10","Guide 2","École"]);
  await dialog.getByRole("button",{name:"Cancel",exact:true}).press("Enter");
  await expect(dialog).toHaveCount(0);
  expect((await call("LoadWorkspace")).design).toEqual(before);
  await choose();
  await dialog.getByRole("button",{name:"Apply sort",exact:true}).press("Enter");
  await expect(labels).toHaveText(["École","Guide 2","Guide 10","Zèbre"]);
  await expect(list).toHaveAttribute("start","9");await expect(list).toHaveAttribute("reversed","");
  await expect(list.locator(":scope > li").last().locator("ul > li")).toHaveText(["Zebra nested link","Aardvark nested"]);
  await expect(list.getByRole("link",{name:"Zebra nested link"})).toHaveAttribute("href","#sort-proof");
  await expect(labels.nth(2).locator("strong")).toHaveText("Guide 10");
  await expect(outline.locator(`[data-outline-path="page:${home.id}/0/3"]`)).toHaveClass(/active/);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(labels).toHaveText(["Zèbre","Guide 10","Guide 2","École"]);
  await page.getByRole("button",{name:"Redo",exact:true}).click();
  await expect(labels).toHaveText(["École","Guide 2","Guide 10","Zèbre"]);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  await page.reload();
  await expect(labels).toHaveText(["École","Guide 2","Guide 10","Zèbre"]);
  const exported=await call("ExportAs","html");
  expect(exported.artifacts).toHaveLength(1);
  const visitor=await browser.newContext({baseURL,javaScriptEnabled:false});
  try {
    const guest=await visitor.newPage();
    await guest.goto("/__e2e__/sorted-list/");
    const ordered=guest.locator("ol#sort-proof");
    await expect(ordered).toHaveAttribute("start","9");
    await expect(ordered).toHaveAttribute("reversed","");
    const published=ordered.locator(":scope > li");
    expect(await published.evaluateAll(items=>items.map(item=>item.firstChild?.textContent?.trim())))
      .toEqual(["École","Guide 2","Guide 10","Zèbre"]);
    await expect(published.last().locator("ul > li")).toHaveText(["Zebra nested link","Aardvark nested"]);
    await expect(published.last().getByRole("link",{name:"Zebra nested link"})).toHaveAttribute("href","#sort-proof");
  } finally {
    await visitor.close();
  }
});
