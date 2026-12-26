import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));
test.use({ actionTimeout: 5000 });

test("one shared divider edit previews its count, updates both placements, and detaches cleanly", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({width:1440,height:950});
  await page.goto("/");
  await createProject(page, "Shared editorial rules");
  const dir=new URL(page.url()).searchParams.get("studio");
  const read = async () => (await (await page.request.post("/call/1548551897",{data:[dir]})).json()).design;
  const seed=await read();
  seed.pages[0].nodes.push(...["library-leading","library-closing"].map(anchor=>({type:"separator",props:{
    dividerKind:"line",dividerStyle:"dashed",anchor,borderWidth:"3px",dividerFixedColor:"#2c3c76",
    boxWidth:anchor==="library-leading"?"40%":"70%",dividerTopic:anchor==="library-leading"?"true":"",
  }})));
  expect((await (await page.request.post("/call/2022586983",{data:[dir,seed]})).json()).saved).toBe(true);
  await page.reload();
  const frame=page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const leading=frame.locator("#library-leading"), closing=frame.locator("#library-closing");
  const dialog=page.getByRole("dialog",{name:"Dividers gallery",exact:true});
  await expect(leading).toHaveCSS("border-top-style","dashed");
  const open = async (entry: typeof leading) => {
    const path=await entry.getAttribute("data-studiora");
    expect(path).toBeTruthy();
    await page.locator(`[data-outline-path="${path}"]`).press("Enter");
    await page.getByRole("tab",{name:"Elements",exact:true}).click();
    await page.locator('[data-command="divider-gallery"]').press("Enter");
    await expect(dialog).toBeVisible();
  };
  await open(leading);
  await dialog.getByRole("button",{name:"Shared line styles",exact:true}).press("Enter");
  await dialog.getByRole("textbox",{name:"Style name",exact:true}).fill("Editorial rules");
  await expect(dialog.getByText("This links one divider.",{exact:true})).toBeVisible();
  await dialog.getByRole("button",{name:"Create and link style",exact:true}).press("Enter");
  await expect(dialog).toBeHidden();

  await open(closing);
  await dialog.getByRole("button",{name:"Shared line styles",exact:true}).press("Enter");
  await dialog.getByRole("combobox",{name:"Style to link",exact:true}).selectOption({label:"Editorial rules"});
  await dialog.getByRole("button",{name:"Link this divider",exact:true}).press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();

  await open(closing);
  await expect(dialog.getByText("Linked placements: 2",{exact:true})).toBeVisible();
  await dialog.getByRole("combobox",{name:"Line style",exact:true}).selectOption("double");
  await dialog.getByRole("textbox",{name:"Thickness",exact:true}).fill("9px");
  await expect(leading).toHaveCSS("border-top-style","dashed");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(closing).toHaveCSS("border-top-style","dashed");
  await open(closing);
  await dialog.getByRole("combobox",{name:"Line style",exact:true}).selectOption("double");
  await dialog.getByRole("textbox",{name:"Thickness",exact:true}).fill("9px");
  await dialog.getByRole("button",{name:"Update linked dividers",exact:true}).press("Enter");
  await expect(dialog).toBeHidden();

  for (const line of [leading,closing]) {
    await expect(line).toHaveCSS("border-top-style","double");
    await expect(line).toHaveCSS("border-top-width","9px");
  }
  await expect(leading).not.toHaveAttribute("aria-hidden","true");
  await expect(closing).toHaveAttribute("aria-hidden","true");

  await page.getByRole("tab",{name:"Elements",exact:true}).focus();
  await page.keyboard.press("Control+z");
  for (const line of [leading,closing]) await expect(line).toHaveCSS("border-top-style","dashed");
  await page.keyboard.press("Control+Shift+z");
  for (const line of [leading,closing]) await expect(line).toHaveCSS("border-top-style","double");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  await page.reload();
  await expect(leading).toHaveCSS("border-top-width","9px");
  await open(closing);
  await dialog.getByRole("button",{name:"Detach this divider",exact:true}).press("Enter");
  await expect(dialog).toBeHidden();
  await expect(closing).toHaveCSS("border-top-style","double");
  await open(leading);
  await expect(dialog.getByText("Linked placements: 1",{exact:true})).toBeVisible();
  await dialog.getByRole("combobox",{name:"Line style",exact:true}).selectOption("solid");
  await dialog.getByRole("button",{name:"Update linked dividers",exact:true}).press("Enter");
  await expect(leading).toHaveCSS("border-top-style","solid");
  await expect(closing).toHaveCSS("border-top-style","double");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  const result=await read();
  expect(result.schema).toBe(19);
  expect(result.dividerStyles).toHaveLength(1);
  const nodes=result.pages[0].nodes;
  expect(nodes.find(n=>n.props?.anchor==="library-leading")?.props.boxWidth).toBe("40%");
  expect(nodes.find(n=>n.props?.anchor==="library-closing")?.props).toMatchObject({boxWidth:"70%",borderWidth:"9px"});
  await page.getByRole("button",{name:"File",exact:true}).click();
  await page.getByRole("menuitem",{name:/^Export…/}).click();
  const exported = page.getByRole("dialog",{name:"Export as…",exact:true});
  await exported.getByRole("radio",{name:/^Static HTML/}).check();
  await exported.getByRole("button",{name:"Export",exact:true}).click();
  await expect(exported.locator("code",{hasText:"shared-editorial-rules-html-site-0.1.0.zip"})).toBeVisible();
  const guest = await browser.newContext({baseURL, javaScriptEnabled:false});
  try {
    const visitor=await guest.newPage();
    for (const width of [390,1280]) {
      await visitor.setViewportSize({width,height:850});
      const pageResponse=await visitor.goto("/__e2e__/shared-divider-export/");
      expect(pageResponse?.ok()).toBe(true);
      await expect(visitor.locator("#library-leading")).toHaveCSS("border-top-style","solid");
      await expect(visitor.locator("#library-closing")).toHaveCSS("border-top-style","double");
      await expect(visitor.locator("#library-leading")).toHaveCSS("border-top-color","rgb(44, 60, 118)");
      const html=await pageResponse?.text() ?? "";
      expect(html).not.toMatch(/Editorial rules|dividerStyleRef|dividerStyles|data-studiora/);
    }
  } finally { await guest.close(); }
});

test("lets a French interface create a linked divider style at laptop width", async ({ page }) => {
  await page.setViewportSize({width:1024,height:900});
  await page.goto("/");
  await createProject(page, "Filet éditorial partagé");
  const dir=new URL(page.url()).searchParams.get("studio");
  const read=async ()=>(await (await page.request.post("/call/1548551897",{data:[dir]})).json()).design;
  const d=await read();
  d.pages[0].nodes.push({type:"separator",props:{dividerKind:"line",dividerStyle:"dotted",anchor:"french-rule"}});
  expect((await (await page.request.post("/call/2022586983",{data:[dir,d]})).json()).saved).toBe(true);
  await page.reload();
  await page.getByRole("button",{name:"File",exact:true}).click();
  await page.getByRole("menuitem",{name:/^Preferences/}).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog",{name:"Préférences",exact:true}).getByRole("button",{name:"Fermer",exact:true}).click();
  const rule = page.frameLocator("iframe.canvas:not(.template-preview-frame)").locator("#french-rule");
  await expect(rule).toHaveCSS("border-top-style","dotted");
  await page.locator(`[data-outline-path="${await rule.getAttribute("data-studiora")}"]`).press("Enter");
  await page.getByRole("tab",{name:"Éléments",exact:true}).press("Enter");
  const command=page.locator('[data-command="divider-gallery"]');
  if (!await command.isVisible()) {
    const group=page.getByRole("button",{name:"Séparateurs",exact:true});
    if (!await group.isVisible()) await page.getByRole("button",{name:"Autres groupes",exact:true}).press("Enter");
    await group.press("Enter");
  }
  await command.press("Enter");
  await page.getByRole("button",{name:"Styles de séparateurs partagés",exact:true}).press("Enter");
  await page.getByRole("textbox",{name:"Nom du style",exact:true}).fill("Filets éditoriaux");
  await page.getByRole("button",{name:"Créer et lier le style",exact:true}).press("Enter");
  await expect.poll(async ()=>(await read()).dividerStyles?.[0]?.name).toBe("Filets éditoriaux");
  await expect(rule).toHaveCSS("border-top-style","dotted");
});
