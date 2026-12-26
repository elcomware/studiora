import { expect, test } from "@playwright/test";
import {createProject} from "./fixtures/create-project";
import {clickRibbonCommand} from "./fixtures/ribbon";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test.use({actionTimeout:8000});
test("upgrades a known legacy gallery only on Apply, conserving photos and links through undo and reopen",async({page})=>{
  await page.goto("/");
  await createProject(page,"Older gallery conversion");
  const dir=new URL(page.url()).searchParams.get("studio");
  expect(dir).toBeTruthy();
  await page.getByRole("tab",{name:"Elements",exact:true}).click();
  await page.locator('[data-command="images"]').click();
  const media=page.getByRole("dialog",{name:"Images and videos"});
  const png=await page.evaluate(()=>{
    const c=document.createElement("canvas");c.height=19;c.width=24;
    const ctx=c.getContext("2d")!;ctx.fillStyle="#635243";ctx.fillRect(0,0,24,19);
    return c.toDataURL("image/png").split(",")[1]!;
  });
  await media.getByLabel("Image or video files").setInputFiles(["old-first.png","old-second.png"].map(name=>({name,mimeType:"image/png",buffer:Buffer.from(png,"base64")})));
  await expect(media.getByRole("listitem").filter({hasText:"old-second.png"})).toBeVisible();
  await media.getByRole("button",{name:"Close",exact:true}).click();
  const read=async()=> (await (await page.request.post("/call/1548551897",{data:[dir]})).json()).design;
  const design=await read();
  const ph=(text:string)=>({type:"paragraph",props:{text,sectionSample:"true"}});
  const c=(src:string,notes:object,caption?:string,anchor?:string)=>({type:"column",props:{width:"33.333%"},children:[
    {type:"group",props:{},children:[{type:"image",props:{src,alt:src?"Authored image":"",...(caption?{caption}:{}),...(anchor?{anchor}:{})}},notes]},
  ]});
  design.pages[0].nodes=[{
    type:"group",props:{tag:"section",sectionCategory:"gallery",sectionFrame:"stack"},children:[
      {type:"group",props:{sectionSlot:"lead"},children:[{type:"heading",props:{text:"Older harbour photographs",level:"2"}}]},
      {type:"group",props:{sectionSlot:"body"},children:[{type:"columns",props:{gap:"1.2rem"},children:[
        c("assets/old-first.png",ph("Opening image"),"Harbour first","first-photo"),
        c("assets/old-second.png",{type:"paragraph",props:{text:"Harbour second"}}),
        c("",ph("Closing image")),
      ]}]},
      {type:"button",props:{text:"Open the existing About page",page:design.pages[1].id}},
    ],
  }];
  const seed=await page.request.post("/call/2022586983",{data:[dir,design]});
  expect(seed.ok()).toBeTruthy();
  await page.reload();
  await page.setViewportSize({width:1366,height:940});
  const canvas=page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const heading=canvas.getByRole("heading",{name:"Older harbour photographs"});
  await expect(heading).toBeVisible();
  const before=await read();
  const components=page.getByRole("tab",{name:"Components",exact:true});
  const dialog=page.getByRole("dialog",{name:"Section library",exact:true});
  const open=async()=>{
    await heading.click();
    await components.click();
    await clickRibbonCommand(page,"section-arrangement","Ready-made sections");
    await expect(dialog).toBeVisible();
  };
  await open();
  const upgrade=dialog.getByRole("checkbox",{name:"Use Gallery layouts",exact:true});
  await expect(upgrade).not.toBeChecked();
  await upgrade.focus(); await upgrade.press("Space");
  await dialog.getByRole("combobox",{name:"Gallery layout",exact:true}).selectOption("filmstrip");
  const preview=dialog.frameLocator("iframe.template-preview-frame").locator('[data-gallery-layout="filmstrip"]');
  await expect(preview.getByRole("img",{name:"Authored image"})).toHaveCount(2);
  await expect(preview.getByText("Harbour first",{exact:true})).toHaveCount(1);
  await expect(preview.getByText("Harbour second",{exact:true})).toHaveCount(1);
  await expect(canvas.locator("[data-gallery-layout]")).toHaveCount(0);
  expect(await read()).toEqual(before);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await read()).toEqual(before);
  await page.getByRole("button",{name:"File",exact:true}).click();
  await page.getByRole("menuitem",{name:/^Preferences/}).click();
  await page.getByLabel("Interface language",{exact:true}).selectOption("fr");
  await page.getByRole("dialog",{name:"Préférences"}).getByRole("button",{name:"Fermer",exact:true}).click();
  await heading.click();
  await page.getByRole("tab",{name:"Composants",exact:true}).click();
  await clickRibbonCommand(page,"section-arrangement","Sections prédéfinies");
  const french=page.getByRole("dialog",{name:"Bibliothèque de sections",exact:true});
  const choose=french.getByRole("checkbox",{name:"Utiliser les dispositions de galerie",exact:true});
  await expect(choose).not.toBeChecked();
  await expect(choose).toHaveAccessibleDescription("Prévisualisez une disposition en conservant les photos, les légendes et les liens.");
  await choose.focus(); await choose.press("Space");
  await french.getByRole("combobox",{name:"Disposition de la galerie",exact:true}).selectOption("filmstrip");
  await french.getByRole("button",{name:"Appliquer la disposition",exact:true}).press("Enter");
  const body=canvas.locator('[data-gallery-layout="filmstrip"]');
  await expect(body.getByRole("img",{name:"Authored image"})).toHaveCount(2);
  await expect(canvas.getByRole("link",{name:"Open the existing About page"})).toHaveAttribute("href",/about/);
  await expect(body.locator("#first-photo")).toHaveCount(1);
  await page.getByRole("button",{name:"Annuler",exact:true}).click();
  await expect(body).toHaveCount(0);
  await page.getByRole("button",{name:"Rétablir",exact:true}).click();
  await expect(body).toHaveCount(1);
  await expect.poll(async () => (await read()).pages[0].nodes[0].props.galleryLayout).toBe("filmstrip");
  await page.reload();
  await expect(body.getByText("Harbour second",{exact:true})).toHaveCount(1);
  await expect(body.locator("[data-gallery-item]")).toHaveCount(2);
});
