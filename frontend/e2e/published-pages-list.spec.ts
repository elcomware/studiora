import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("published pages lists are added by keyboard and stay scoped after saving", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 960 });
  await page.goto("/");
  await createProject(page, "Published resource collection", "blank");
  const id = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const key = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${key}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design } = await call("LoadWorkspace", id);
  design.pages = [
    {id:"home",slug:"home",title:"Collection home",home:true,status:"publish",nodes:[]},
    {id:"zebra",slug:"zebra",title:"Zebra guide",status:"publish",nodes:[]},
    {id:"alder",slug:"alder",title:"Alder guide",status:"publish",nodes:[]},
    {id:"draft",slug:"draft",title:"Draft guide",status:"draft",nodes:[]},
    {id:"lang",slug:"lang",title:"French only",language:"fr",status:"publish",nodes:[]},
  ];
  design.site = {...design.site,language:"en",locales:[{tag:"fr",label:"Français"}]};
  for (const menu of design.menus ?? []) menu.items = [];
  const seeded = await call("SaveDesign", id, design);
  expect(seeded.saved, JSON.stringify(seeded)).toBe(true);
  await page.reload();

  await page.keyboard.press("Control+k");
  const finder = page.getByRole("dialog", {name:"Find a command",exact:true});
  await finder.getByRole("searchbox").fill("Published pages list");
  await expect(finder.getByRole("option",{name:/^Add Published pages list/})).toBeVisible();
  await finder.getByRole("searchbox").press("Enter");
  const inspector=page.getByRole("complementary",{name:"Inspector"});
  await expect(inspector.getByText(/Static HTML/)).toBeVisible();
  const canvas = page.frameLocator("iframe.canvas");
  const rows = canvas.locator(".published-page-list > li");
  await expect(rows).toHaveText(["Zebra guide","Alder guide"]);
  await inspector.getByLabel("Order",{exact:true}).selectOption("title");
  await inspector.getByLabel("Maximum pages",{exact:true}).selectOption("1");
  await expect(rows).toHaveText(["Alder guide"]);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(rows).toHaveText(["Alder guide","Zebra guide"]);
  await inspector.getByLabel("Maximum pages",{exact:true}).selectOption("1");
  await inspector.getByLabel("Item badge",{exact:true}).fill("Resource");
  await inspector.getByLabel("Badge position",{exact:true}).selectOption("before");
  await expect(rows).toHaveText(["Resource Alder guide"]);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  const after=await call("LoadWorkspace",id);
  expect(after.design.schema).toBe(16);
  expect(after.design.pages.find((p:{id:string})=>p.id==="home").nodes[0].props.pageListLimit).toBe("1");
  await page.reload();
  await expect(rows).toHaveText(["Resource Alder guide"]);
  await expect(canvas.locator(".published-page-list")).not.toContainText(/Draft guide|French only|Collection home/);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog",{name:"Préférences",exact:true}).getByRole("button",{name:"Fermer",exact:true}).click();
  await page.keyboard.press("Control+k");
  const french = page.getByRole("searchbox",{name:"Rechercher une commande"});
  await french.fill("Liste des pages publiées");
  await expect(page.getByRole("option",{name:/^Ajouter : Liste des pages publiées/i})).toBeVisible();
  await french.press("Enter");
  await expect(page.getByRole("complementary",{name:"Inspecteur"}).getByLabel("Nombre maximal de pages",{exact:true})).toBeVisible();
  await expect(canvas.locator("html")).toHaveAttribute("lang","en");
});
