import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { DNode, Doc } from "../src/studio/doc";

test("configures visitor list tools explicitly and keeps category copy and native numbering", async ({page}) => {
  await page.goto("/");
  await createProject(page,"Visitor list authoring");
  const dir = new URL(page.url()).searchParams.get("studio");
  const rpc = async (method:string,...args:unknown[]) => {
    const hash = [...`studiora/internal/presentation/desktop.API.${method}`].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
    const res = await page.request.post(`/call/${hash}`, {data:[dir,...args]});
    expect(res.ok()).toBe(true);
    return res.json();
  };
  const d:Doc=(await rpc("LoadWorkspace")).design;
  const home=d.pages!.find(p=>p.home)!;
  const original:DNode={type:"list",props:{ordered:"true",start:"9",reversed:"true"},children:[
    {type:"list-item",props:{text:"École et dessin",rich:`<a href="#courses">École et dessin</a>`}},
    {type:"list-item",props:{text:"Peer item"}},
  ]};
  const nodes:DNode[]=[original,{type:"heading",props:{text:"Course list",level:"2",anchor:"courses"}}];
  expect((await rpc("SaveDesign",{...d,pages:d.pages!.map(p=>p===home?{...p,nodes}:p)})).saved).toBe(true);
  await page.reload();
  const before:Doc=(await rpc("LoadWorkspace")).design;
  const outline=page.getByRole("complementary",{name:"Outline",exact:true});
  const inspector=page.getByRole("complementary",{name:"Inspector",exact:true});
  const listPath=`page:${home.id}/0`;
  const row=outline.locator(`[data-outline-path="${listPath}"]`);
  await row.press("Enter");
  await inspector.getByRole("tab",{name:"Content",exact:true}).press("Enter");
  const launcher=inspector.getByRole("button",{name:"Visitor list tools…",exact:true});
  await expect(launcher).toBeVisible({timeout:3500});
  await launcher.press("Enter");
  const dialog=page.getByRole("dialog",{name:"Visitor list tools",exact:true});
  const anchor=dialog.getByRole("textbox",{name:"List anchor",exact:true});
  await expect(anchor).toBeFocused();
  const apply=dialog.getByRole("button",{name:"Apply",exact:true});
  await dialog.getByRole("checkbox",{name:"Search",exact:true}).check();
  await expect(apply).toBeDisabled();
  await anchor.fill("courses");
  await expect(apply).toBeDisabled();
  await anchor.fill("learning");
  await dialog.getByRole("checkbox",{name:"Category filter",exact:true}).check();
  await dialog.getByRole("checkbox",{name:"Initial filter",exact:true}).check();
  await dialog.getByRole("textbox",{name:"Items to show first",exact:true}).fill("2");
  await page.keyboard.press("Escape");
  await expect(launcher).toBeFocused();
  expect((await rpc("LoadWorkspace")).design).toEqual(before);

  await launcher.click();
  await anchor.fill("learning");
  await dialog.getByRole("checkbox",{name:"Search",exact:true}).check();
  await dialog.getByRole("checkbox",{name:"Category filter",exact:true}).check();
  await dialog.getByRole("checkbox",{name:"Initial filter",exact:true}).check();
  await dialog.getByRole("textbox",{name:"Items to show first",exact:true}).fill("2");
  await apply.click();
  const canvas=page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const list=canvas.locator("ol#learning");
  await expect(list).toHaveAttribute("start","9");
  await expect(list).toHaveAttribute("reversed","");
  await expect(list).not.toHaveAttribute("data-studiora-visitor-list","");
  await expect(list.getByRole("link",{name:"École et dessin"})).toBeVisible();
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(list).toHaveCount(0);
  await page.getByRole("button",{name:"Redo",exact:true}).click();
  await expect(list).toBeVisible();
  await expect.poll(async()=>(await rpc("LoadWorkspace")).design.schema).toBe(12);
  await page.reload();
  await expect(list).toBeVisible();

  const expand=row.locator("xpath=../..").getByRole("button",{name:/^Expand /});
  if (await expand.count()) await expand.press("Enter");
  await outline.locator(`[data-outline-path="${listPath}/0"]`).press("Enter");
  await inspector.getByRole("tab",{name:"Content",exact:true}).press("Enter");
  await inspector.getByRole("button",{name:"Edit category…",exact:true}).press("Enter");
  const category=page.getByRole("dialog",{name:"List item category",exact:true});
  const categoryApply=category.getByRole("button",{name:"Apply",exact:true});
  await category.getByRole("textbox",{name:"Category label",exact:true}).fill("فعاليات");
  await expect(categoryApply).toBeDisabled();
  await category.getByRole("textbox",{name:"Category ID",exact:true}).fill("events");
  await categoryApply.click();
  await expect.poll(async()=>{
    const saved:Doc=(await rpc("LoadWorkspace")).design;
    return saved.pages!.find(p=>p.home)!.nodes[0].children![0].props;
  }).toEqual({text:"École et dessin",rich:`<a href="#courses">École et dessin</a>`,visitorCategoryKey:"events",visitorCategoryLabel:"فعاليات"});
  await expect(list.getByRole("listitem").nth(1)).toHaveText("Peer item");
  await page.getByRole("button",{name:"File",exact:true}).click();
  await page.getByRole("menuitem",{name:/^Preferences/}).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog",{name:"Préférences"}).getByRole("button",{name:"Fermer"}).click();
  const frenchLauncher=page.getByRole("button",{name:"Modifier la catégorie…",exact:true});
  await frenchLauncher.press("Enter");
  const frenchDialog=page.getByRole("dialog",{name:"Catégorie de l’élément",exact:true});
  await expect(frenchDialog.getByRole("textbox",{name:"Libellé de la catégorie",exact:true})).toBeFocused();
  await expect(frenchDialog.getByRole("textbox",{name:"Libellé de la catégorie",exact:true})).toHaveValue("فعاليات");
  await frenchDialog.getByRole("button",{name:"Annuler",exact:true}).click();
  await expect(frenchLauncher).toBeFocused();
});
