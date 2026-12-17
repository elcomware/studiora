import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc, DNode } from "../src/studio/doc";

test("styles a native numbered sequence without changing reversed numbers or saved columns", async ({page})=>{
  await page.setViewportSize({width:1560,height:960});
  await page.goto("/");
  await createProject(page,"Ordered Steps Proof");
  const dir=new URL(page.url()).searchParams.get("studio");
  const call=async(id:number,...args:unknown[])=>{
    const response=await page.request.post(`/call/${id}`,{data:[dir,...args]});expect(response.ok()).toBe(true);return response.json();
  };
  const doc:Doc=(await call(1548551897)).design,home=doc.pages?.find(p=>p.home);
  const list:DNode={type:"list",props:{anchor:"process-steps",ordered:"true",start:"9",reversed:"true",listColumns:"2"},children:[
    {type:"list-item",props:{text:"Start with a short step."}},
    {type:"list-item",props:{text:"Keep this intentionally longer explanation attached to its step.",rich:'Keep this intentionally longer <a href="#process-steps">explanation</a> attached to its step.'}},
    {type:"list-item",props:{text:"Review the outcome."}},
  ]};
  const seed=await call(2022586983,{...doc,pages:doc.pages?.map(p=>p===home?{...p,nodes:[list]}:p)});
  expect(seed.saved).toBe(true);
  await page.reload();
  const outline=page.getByRole("complementary",{name:"Outline",exact:true});
  const inspector=page.getByRole("complementary",{name:"Inspector",exact:true});
  const frame=page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const root=frame.locator("ol#process-steps"), rows=root.locator(":scope > li");
  await expect(root).toHaveClass(/studiora-list-columns-2/);
  const choose=async()=>{
    await outline.locator(`[data-outline-path="page:${home?.id}/0"]`).press("Enter");
    await inspector.getByRole("tab",{name:"Layout",exact:true}).press("Enter");
  };
  await choose();
  const style=inspector.getByRole("combobox",{name:"Step markers",exact:true});
  await style.selectOption("circle");
  await expect(root).toHaveClass(/studiora-steps-circle/);
  await expect(root).not.toHaveClass(/studiora-list-columns-2/);
  await expect(root).toHaveAttribute("start","9");
  await expect(root).toHaveAttribute("reversed","");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(1).getByRole("link",{name:"explanation"})).toHaveAttribute("href","#process-steps");
  const css=await rows.evaluateAll(xs=>xs.map(e=>[getComputedStyle(e,"::before").content,getComputedStyle(e,"::after").content]));
  expect(css.every(x=>x[0].includes("counter(list-item"))).toBe(true);
  expect(css.map(x=>x[1])).toEqual(['""','""',"none"]);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(root).toHaveClass(/studiora-list-columns-2/);
  await page.getByRole("button",{name:"Redo",exact:true}).click();
  await expect(root).toHaveClass(/studiora-steps-circle/);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  const saved=(await call(1548551897)).design;
  expect(saved.schema).toBe(8);
  expect(saved.pages.find((p:{id:string})=>p.id===home?.id).nodes[0].props.listColumns).toBe("2");
  await page.reload();
  await expect(root).toHaveClass(/studiora-steps-circle/);
  await choose();
  await style.selectOption("");
  await expect(root).toHaveClass(/studiora-list-columns-2/);
  await expect(root).not.toHaveClass(/studiora-steps-circle/);
});

test("keeps long native step numbers legible at wide and narrow widths",async({page,browser,baseURL})=>{
  await page.setViewportSize({width:1560,height:960});
  await page.goto("/");
  await createProject(page,"Step width proof");
  const dir=new URL(page.url()).searchParams.get("studio");
  const call=async(id:number,...args:unknown[])=>{
    const response=await page.request.post(`/call/${id}`,{data:[dir,...args]});expect(response.ok()).toBe(true);return response.json();
  };
  const doc:Doc=(await call(1548551897)).design,home=doc.pages?.find(p=>p.home);
  const nodes:DNode[]=[
    {type:"list",props:{anchor:"six-digit",ordered:"true",start:"999999",reversed:"true",listSteps:"large"},children:[
      {type:"list-item",props:{text:"Read procedure",rich:'<a href="#roman">Read procedure</a>'}},
      {type:"list-item",props:{text:"Finish safely"}},
    ]},
    {type:"list",props:{anchor:"roman",ordered:"true",start:"3888",reversed:"true",numberStyle:"upper-roman",listSteps:"circle"},children:[
      {type:"list-item",props:{text:"The long Roman number remains native"}},
      {type:"list-item",props:{text:"Continue without clipping the words"}},
    ]},
  ];
  const stored=await call(2022586983,{...doc,pages:doc.pages?.map(p=>p===home?{...p,nodes}:p)});
  expect(stored.issues).toEqual([]);expect(stored.saved).toBe(true);
  await page.reload();
  const canvas=page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  await expect(canvas.locator("ol#six-digit")).toHaveClass(/studiora-step-label-wide/);
  await expect(canvas.locator("ol#roman")).toHaveClass(/studiora-step-label-native/);
  expect((await call(1548551897)).design.pages.find((p:{id:string})=>p.id===home?.id).nodes[1].props.listSteps).toBe("circle");
  const key=[..."studiora/internal/presentation/desktop.API.ExportAs"]
    .reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
  expect((await call(key,"html")).artifacts).toHaveLength(1);
  const context=await browser.newContext({baseURL,javaScriptEnabled:false,viewport:{width:520,height:500}});
  try {
    const guest=await context.newPage();
    await guest.goto("/__e2e__/step-width/");
    const six=guest.locator("ol#six-digit"), roman=guest.locator("ol#roman"), first=six.locator(":scope > li").first();
    await expect(six).toHaveAttribute("start","999999");await expect(six).toHaveAttribute("reversed","");
    await expect(roman).toHaveAttribute("start","3888");await expect(roman).toHaveCSS("list-style-type","upper-roman");
    await expect.poll(()=>first.evaluate(e=>getComputedStyle(e,"::before").content)).toContain("counter(list-item");
    await expect.poll(()=>roman.locator(":scope > li").first().evaluate(e=>getComputedStyle(e,"::before").content)).toBe("none");
    await guest.setViewportSize({width:185,height:500});
    await expect.poll(()=>first.evaluate(e=>getComputedStyle(e,"::before").content)).toBe("none");
    await expect(first).toHaveCSS("list-style-position","inside");
    await expect(six.getByRole("link",{name:"Read procedure"})).toHaveAttribute("href","#roman");
  } finally {
    await context.close();
  }
});
