import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

test("binds resource links to the selected menu without changing the normal menu", async ({page,browser,baseURL})=>{
  await page.setViewportSize({width:1540,height:940});
  await page.goto("/");
  await createProject(page,"Resource menu proof");
  const id=new URL(page.url()).searchParams.get("studio");
  const call=async(method:string,...args:unknown[])=>{
    const key=[...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
    const r=await page.request.post(`/call/${key}`,{data:[id,...args]});expect(r.ok()).toBe(true);return r.json();
  };
  const doc:Doc=(await call("LoadWorkspace")).design,home=doc.pages!.find(p=>p.home)!;
  doc.site={...doc.site,seo:{baseUrl:"https://community.example.test"}};
  doc.menus![0].items=[
    {label:"Opening hours",page:home.id,anchor:"hours"},
    {label:"Library guides",url:"https://library.example.test/",items:[{label:"Browse catalog",url:"https://library.example.test/catalog"}]},
    {label:"Email the librarian",url:"mailto:library@example.test"},
  ];
  home.nodes=[
    {type:"heading",props:{anchor:"hours",text:"Opening hours"}},
    {type:"menu",props:{anchor:"resource-proof",menu:doc.menus![0].id,overlay:"always"}},
  ];
  const seeded=await call("SaveDesign",doc);
  expect(seeded.saved).toBe(true);expect(seeded.issues).toEqual([]);
  await page.reload();
  const frame=page.frameLocator("iframe.canvas:not(.template-preview-frame)"), resource=frame.locator("nav#resource-proof");
  await expect(resource.locator(".menu-overlay")).toHaveCount(1);
  await page.locator(`[data-outline-path="page:${home.id}/1"]`).press("Enter");
  const inspector=page.getByRole("complementary",{name:"Inspector"});
  await inspector.getByRole("tab",{name:"Content",exact:true}).click();
  const display=inspector.getByRole("combobox",{name:"Menu display",exact:true});
  await expect(display).toBeVisible({timeout:5000});
  await display.selectOption("resources");
  await expect(resource).toHaveClass(/studiora-resource-list/);
  await expect(resource.locator(".menu-overlay")).toHaveCount(0);
  await expect(frame.locator("header .menu")).not.toHaveClass(/studiora-resource-list/);
  await expect(inspector.getByRole("combobox",{name:"Collapse behind a menu button"})).toHaveCount(0);
  const library=resource.getByRole("link",{name:"Library guides",exact:true});
  await expect(library).toHaveAccessibleDescription("External site");
  await expect(resource.getByRole("link",{name:"Email the librarian",exact:true})).not.toHaveAccessibleDescription("External site");
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(resource.locator(".menu-overlay")).toHaveCount(1);
  await page.getByRole("button",{name:"Redo",exact:true}).click();
  await expect(resource).toHaveClass(/studiora-resource-list/);
  await page.getByRole("tab",{name:"Menu",exact:true}).click();
  await page.locator('[data-command="menu-editor"]').click();
  const menu=page.getByRole("dialog",{name:"Menu items"});
  await menu.getByRole("button",{name:"Library guides",exact:true}).click();
  await menu.getByRole("textbox",{name:"Label of Library guides",exact:true}).fill("Regional library guides");
  await expect(menu.getByText("All changes saved",{exact:true})).toBeVisible();
  await menu.getByRole("button",{name:"Close",exact:true}).click();
  await expect(resource.getByRole("link",{name:"Regional library guides",exact:true})).toBeVisible();
  const stored=(await call("LoadWorkspace")).design;
  expect(stored.schema).toBe(9);
  expect(stored.pages.find((p:{id:string})=>p.id===home.id).nodes[1].props.overlay).toBe("always");
  await page.reload();
  await expect(resource.getByRole("link",{name:"Regional library guides",exact:true})).toBeVisible();
  expect((await call("ExportAs","html")).artifacts).toHaveLength(1);
  const guest=await browser.newContext({baseURL,javaScriptEnabled:false,viewport:{width:360,height:560}});
  try{
    const visit=await guest.newPage();await visit.goto("/__e2e__/resource-menu/");
    const list=visit.locator("nav#resource-proof");
    await expect(list.getByRole("link",{name:"Regional library guides",exact:true})).toHaveAccessibleDescription("External site");
    await expect(list.getByRole("link",{name:"Opening hours",exact:true})).toHaveAttribute("href",/#hours$/);
    await expect(list.getByRole("link",{name:"Browse catalog",exact:true})).toHaveAttribute("href","https://library.example.test/catalog");
    await expect(list.locator("a[target]")).toHaveCount(0);
  }finally{await guest.close();}
});
