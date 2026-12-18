# DEV-DIV-13: divider palette linkage in Studio and Static HTML

18 December 2026. Opt-in read-only product witness; only a disposable synthetic workspace was edited. Exact #119 ordered test merge `b2e7e71d0f9ae1235bc71b6c65f645a1c4c80bc`, tree `a0d22d8276fc976ec10b90af6aa150cce69087d9`. Chromium 158 with real Studio and Go services: changed a selected palette token from #247651 to #b44c36 using the synthetic workspace API, reopened the canvas and observed the token-bound double rule change while a second explicitly different palette-bound dashed rule remained #2c3c76. Both retained their original token references on disk. Exported the actual Static HTML ZIP from the editor; its scriptless visitor output had the same colors at 390 and 1280 CSS px without editor markers. Focused browser wrapper passed (1.9s test, 3.643s total). The first scratch run used the wrong fixture project name, so no export matched the exact expected archive; Studio colors already passed. The corrected name matches the existing test export route. This verifies scoped token behavior, not all divider recipes, actual WordPress/Woo parity, a literal fixed-value custom color, or private alpha.

## Reproduction

Save this opt-in fixture as `frontend/e2e/divider-palette-witness.spec.ts` in a disposable checkout of the exact source above. Run with the repo's Go/Bun and local Chromium: `CGO_ENABLED=0 STUDIORA_E2E_CHROMIUM=/path/to/chromium STUDIORA_E2E_SPEC=e2e/divider-palette-witness.spec.ts go test -tags 'server e2e' -run '^TestStudioInBrowser$' -count=1 -v ./tests/e2e/`. Do not add this opt-in fixture to the standard suite without separately reviewing and registering it.

```ts
import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("divider follows changed token in Studio and exact scriptless static export", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({width:1440,height:960});
  await page.goto("/");
  await createProject(page,"Fade rule thickness");
  const id = new URL(page.url()).searchParams.get("studio");
  expect(id).toBeTruthy();
  async function call(method:string,...args:unknown[]) {
    const hash=[...`studiora/internal/presentation/desktop.API.${method}`].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
    const res=await page.request.post(`/call/${hash}`,{data:args});
    expect(res.ok()).toBeTruthy(); return res.json();
  }
  const {design}=await call("LoadWorkspace",id);
  design.tokens.colors.push({slug:"test-divider-color",name:"Divider colour witness",value:"#247651"},
    {slug:"test-divider-reference",name:"Unchanged reference",value:"#2c3c76"});
  design.pages[0].nodes=[
    {type:"heading",props:{text:"Palette witness",level:"1"}},
    {type:"separator",props:{dividerKind:"line",dividerStyle:"double",anchor:"test-linked-divider",color:"test-divider-color"}},
    {type:"separator",props:{dividerKind:"line",dividerStyle:"dashed",anchor:"test-reference-divider",color:"test-divider-reference"}},
  ];
  let receipt=await call("SaveDesign",id,design);
  expect(receipt.saved,JSON.stringify(receipt)).toBe(true);
  await page.reload();
  const canvas=page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const linked=canvas.locator("#test-linked-divider"),other=canvas.locator("#test-reference-divider");
  await expect(linked).toHaveCSS("color","rgb(36, 118, 81)");
  await expect(other).toHaveCSS("color","rgb(44, 60, 118)");
  const {design:current}=await call("LoadWorkspace",id);
  current.tokens.colors.find((c:{slug:string})=>c.slug==="test-divider-color").value="#b44c36";
  receipt=await call("SaveDesign",id,current);
  expect(receipt.saved,JSON.stringify(receipt)).toBe(true);
  await page.reload();
  await expect(linked).toHaveCSS("color","rgb(180, 76, 54)");
  await expect(other).toHaveCSS("color","rgb(44, 60, 118)");
  const saved=(await call("LoadWorkspace",id)).design;
  expect(saved.pages[0].nodes.map((n:{props:{color?:string}})=>n.props.color)).toEqual([undefined,"test-divider-color","test-divider-reference"]);
  await page.getByRole("button",{name:"File",exact:true}).click();
  await page.getByRole("menuitem",{name:/^Export…/}).click();
  const exported=page.getByRole("dialog",{name:"Export as…",exact:true});
  await exported.getByRole("radio",{name:/^Static HTML/}).check();
  await exported.getByRole("button",{name:"Export",exact:true}).click();
  await expect(exported.locator("code",{hasText:"fade-rule-thickness-html-site-0.1.0.zip"})).toBeVisible();
  const c=await browser.newContext({baseURL,javaScriptEnabled:false});
  try {
    const guest=await c.newPage();
    for (const width of [390,1280]) {
      await guest.setViewportSize({width,height:850});
      await guest.goto("/__e2e__/fade-rule-export/");
      await expect(guest.locator("#test-linked-divider")).toHaveCSS("color","rgb(180, 76, 54)");
      await expect(guest.locator("#test-reference-divider")).toHaveCSS("color","rgb(44, 60, 118)");
    }
    await expect(guest.locator("[data-studiora]")).toHaveCount(0);
  } finally { await c.close(); }
});
```
