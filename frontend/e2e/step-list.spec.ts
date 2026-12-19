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

test("chooses horizontal Steps without changing numbering and returns to vertical at phone width", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1600, height: 940 });
  await page.goto("/");
  await createProject(page, "Horizontal steps choice");
  const dir = new URL(page.url()).searchParams.get("studio");
  const call = async (id: number, ...args: unknown[]) => {
    const response = await page.request.post(`/call/${id}`, { data: [dir, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const document: Doc = (await call(1548551897)).design;
  const home = document.pages!.find(p => p.home)!;
  const steps: DNode = {
    type: "list", props: { anchor: "workshop-plan", ordered: "true", reversed: "true", start: "9", listSteps: "circle" },
    children: ["Share a brief", "Agree on the scope", "Start the work"].map(text => ({ type: "list-item", props: { text } })),
  };
  const seeded = await call(2022586983, { ...document, pages: document.pages!.map(p => p === home ? { ...p, nodes: [steps] } : p) });
  expect(seeded.saved).toBe(true);
  await page.reload();
  const frame = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const list = frame.locator("ol#workshop-plan");
  const rows = list.locator(":scope > li");
  const vertical = async () => await rows.evaluateAll(items => items[1].getBoundingClientRect().top > items[0].getBoundingClientRect().top + 4);
  await expect(list).toHaveClass(/studiora-steps-circle/);
  await expect.poll(vertical).toBe(true);
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const outline = page.getByRole("complementary", { name: "Outline" });
  await outline.locator(`[data-outline-path="page:${home.id}/0"]`).press("Enter");
  await inspector.getByRole("tab", { name: "Layout", exact: true }).press("Enter");
  const choice = inspector.getByRole("combobox", { name: "Step layout", exact: true });
  await choice.selectOption("horizontal");
  await expect(list).toHaveClass(/studiora-steps-horizontal/);
  await expect.poll(vertical).toBe(false);
  await expect(list).toHaveAttribute("start", "9");
  await expect(list).toHaveAttribute("reversed", "");
  await expect(rows).toHaveText(["Share a brief", "Agree on the scope", "Start the work"]);
  const widths = page.getByRole("group", { name: "Canvas width" });
  await widths.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect.poll(vertical).toBe(true);
  await expect(list).toHaveClass(/studiora-steps-horizontal/);
  await widths.getByRole("button", { name: "Desktop", exact: true }).click();
  await expect.poll(vertical).toBe(false);
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(list).not.toHaveClass(/studiora-steps-horizontal/);
  await expect.poll(vertical).toBe(true);
  await page.getByRole("button", { name: "Redo", exact: true }).press("Enter");
  await expect(list).toHaveClass(/studiora-steps-horizontal/);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(list).toHaveClass(/studiora-steps-horizontal/);
  const saved = (await call(1548551897)).design as Doc;
  expect(saved.schema).toBe(21);
  expect(saved.pages!.find(p => p.home)!.nodes![0].props).toMatchObject({ stepLayout: "horizontal", start: "9", reversed: "true" });

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exports = page.getByRole("dialog", { name: "Export as…" });
  await exports.getByRole("radio", { name: /^Static HTML/ }).check();
  await exports.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exports.getByText(/html-site-.*\.zip/)).toBeVisible();
  await page.keyboard.press("Escape");
  const publicContext = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 1200, height: 820 } });
  try {
    const guest = await publicContext.newPage();
    await guest.goto("/__e2e__/horizontal-steps/");
    const exported = guest.locator("ol#workshop-plan.studiora-steps-horizontal");
    const rows = exported.locator(":scope > li");
    await expect(rows).toHaveText(["Share a brief", "Agree on the scope", "Start the work"]);
    const stacked = async () => await rows.evaluateAll(items => items[1].getBoundingClientRect().top > items[0].getBoundingClientRect().top + 4);
    await expect.poll(stacked).toBe(false);
    await guest.setViewportSize({ width: 390, height: 820 });
    await expect.poll(stacked).toBe(true);
    await expect(exported).toHaveAttribute("reversed", "");
    await expect(exported).toHaveAttribute("start", "9");
    await guest.emulateMedia({ media: "print" });
    await guest.setViewportSize({ width: 1200, height: 820 });
    await expect.poll(stacked).toBe(true);
    await expect.poll(() => rows.first().evaluate(el => getComputedStyle(el, "::before").content)).toBe("none");
    await guest.emulateMedia({ media: "screen", forcedColors: "active" });
    await expect.poll(stacked).toBe(true);
    await expect.poll(() => rows.first().evaluate(el => getComputedStyle(el, "::before").content)).toBe("none");
  } finally {
    await publicContext.close();
  }
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language", { exact: true }).selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator(`[data-outline-path="page:${home.id}/0"]`).press("Enter");
  const frenchInspector = page.locator(".inspector");
  await frenchInspector.getByRole("tab", { name: "Disposition", exact: true }).press("Enter");
  const frenchLayout = frenchInspector.getByRole("combobox", { name: "Disposition des étapes", exact: true });
  await expect(frenchLayout).toHaveValue("horizontal");
  await frenchInspector.getByRole("combobox", { name: "Repères des étapes", exact: true }).selectOption("");
  await expect(frenchLayout).toHaveAccessibleDescription(/en pause/);
  await expect(frenchLayout).toHaveValue("horizontal");
  await expect(list).not.toHaveClass(/studiora-steps-horizontal/);
  await page.getByRole("button", { name: "Annuler", exact: true }).press("Enter");
  await expect(list).toHaveClass(/studiora-steps-horizontal/);
  await expect(list.locator(":scope > li")).toHaveText(["Share a brief", "Agree on the scope", "Start the work"]);
});
