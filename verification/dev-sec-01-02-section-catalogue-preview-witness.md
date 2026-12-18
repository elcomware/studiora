# DEV-SEC-01/02: actual Section Library preview coverage

18 December 2026. Read-only product inspection in Chromium 158 with the real Studio frontend and Go workspace API. Exact product checkout was GitHub's ordered test merge for #117, `ef9ef29683e2846349c346fd1070234459861419`, tree `2dea6e4560371803323ecf9520ef1e8c20cba8d3`. The browser witness below was a temporary opt-in spec in a disposable checkout. It changes no product code and opens no second product draft.

- All **16** categories offered the same **eight shared frame choices**. For each ordinary new-section baseline, we measured section text alignment, grid track widths, padding/background and the computed positions and widths of lead/body/action in actual preview frames. All 16 had eight distinguishable frame signatures at 1,280px and six at 390px. For the measured Footer case, `stack`, `left`, and `right` converged on phone; the other five remained distinct. The renderer intentionally switches the left/right columns on container width, so selecting a desktop side is not proof of a separate phone composition.
- The actual previews expose explicit Desktop and Phone buttons; this does not establish a per-card hover preview or eight category-specific recipes. The category-specific interactions and adapter coverage still need independent acceptance. Do not count toggling a shared frame as a new category-specific composition.
- A synthetic project palette and Arial type appeared in the actual Footer preview, with a project logo fixture loaded at its intrinsic 40px width. The existing **Original colors** control changed the measured palette and typeface to the original preset while retaining the logo. Cancel left persisted project design exactly unchanged. In a second pass, inserting while Original colors was active still used the project palette, its Arial font and its logo on the canvas, and persisted the unchanged token and part records. This certifies a logo-bearing Footer, not a claim that every category injects a logo. The control label currently names only colors although it also switches type.
- Focused Go browser wrapper passed, one Chromium witness in 28.9s (30.975s wrapper); original scratch unregistered-spec check correctly refused counting an unregistered spec as part of the full suite. This receipt intentionally invokes only the named browser wrapper for the opt-in witness. Exact hosted branch gates, WordPress/Woo/Drupal visitor behavior, manual M1 and real final installers are separate. Both stories remain partial.

## Reproduce in a disposable checkout

Write the fixture below to `frontend/e2e/section-coverage-witness.spec.ts`; do not add it to a product branch just to run the probe. Use the repo's Go/Bun, a compatible local Chromium, and the exact source above. Run `CGO_ENABLED=0 STUDIORA_E2E_CHROMIUM=/path/to/chromium STUDIORA_E2E_SPEC=e2e/section-coverage-witness.spec.ts go test -tags 'server e2e' -run '^TestStudioInBrowser$' -count=1 -v ./tests/e2e/`. The synthetic logo URL is intercepted locally; no logo server is contacted. Fixture SHA256: `aae238325adbc3a53de672efc004092a3d90bf27c8293e7d43baa7678447181a`.

```ts
import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("section catalogue evidence for supported frames and preview-only house branding", async ({ page }) => {
  test.setTimeout(180_000);
  const customLogo = "https://example.com/studiora-audit-mark.svg";
  await page.route(customLogo, route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="#147355"/></svg>',
  }));
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/");
  await createProject(page, "Catalogue evidence only", "simple");
  const id = new URL(page.url()).searchParams.get("studio");
  expect(id).toBeTruthy();
  async function call(method: string, ...args: unknown[]) {
    const key = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const res = await page.request.post(`/call/${key}`, { data: args });
    expect(res.ok()).toBeTruthy();
    return res.json();
  }
  const { design } = await call("LoadWorkspace", id);
  design.tokens.colors.push({slug:"witness-background",name:"Witness background",value:"#dbead8"},
    {slug:"witness-ink",name:"Witness ink",value:"#19314a"});
  design.tokens.fonts.push({slug:"witness-type",name:"Witness sans",stack:"Arial, sans-serif"});
  Object.assign(design.tokens.base,{ background:"witness-background",text:"witness-ink",font:"witness-type",headingFont:"witness-type" });
  design.parts[0].nodes.unshift({type:"site-logo",props:{src:customLogo,alt:"Synthetic witness mark"}});
  const saved = await call("SaveDesign", id, design);
  expect(saved.saved,JSON.stringify(saved)).toBe(true);
  await page.reload();
  const before = (await call("LoadWorkspace", id)).design;
  await page.getByRole("tab",{name:"Components",exact:true}).click();
  await page.locator('[data-command="section-library"]').click();
  const dialog = page.getByRole("dialog",{name:"Section library",exact:true});
  const category = dialog.getByRole("combobox",{name:"Category"});
  const keys = await category.locator("option").evaluateAll(options => options.map(o => (o as HTMLOptionElement).value));
  const radios = dialog.getByRole("radio");
  const frames = await radios.evaluateAll(options => options.map(o => (o as HTMLInputElement).value));
  expect(keys).toHaveLength(16);
  expect(frames).toHaveLength(8);
  const preview = dialog.locator("iframe.template-preview-frame");
  const inside = preview.contentFrame();
  const matrix: Record<string,{desktop:number,phone:number}> = {};
  for (const key of keys) {
    await category.selectOption(key);
    const out = {desktop:0,phone:0};
    for (const [label,width] of [["Desktop preview",1280],["Phone preview",390]] as const) {
      await dialog.getByRole("button",{name:label,exact:true}).click();
      await expect(preview).toHaveCSS("width",`${width}px`);
      const signatures = new Map<string,string[]>();
      for (const frame of frames) {
        await dialog.locator(`input[type="radio"][value="${frame}"]`).check();
        const section = inside.locator(`.section-category-${key}.section-frame-${frame}`);
        await expect(section).toBeVisible();
        const signature = await section.evaluate(el=>{
          const cs=getComputedStyle(el), box=el.getBoundingClientRect();
          const geom=(child:Element|null)=>{
            if(!child)return null;
            const r=child.getBoundingClientRect();
            const s=getComputedStyle(child);
            return [Math.round(r.left-box.left),Math.round(r.top-box.top),Math.round(r.width),s.borderBlockStartWidth,s.paddingBlockStart];
          };
          return JSON.stringify([cs.gridTemplateColumns,cs.textAlign,cs.paddingBlockStart,cs.paddingInlineStart,
            cs.backgroundColor,cs.borderRadius,geom(el.querySelector(":scope > .section-slot-lead")),
            geom(el.querySelector(":scope > .section-slot-body")),geom(el.querySelector(":scope > .section-slot-action"))]);
        });
        signatures.set(signature,[...(signatures.get(signature) ?? []),frame]);
      }
      if(key==="footer")console.log("FOOTER_FRAME_GROUPS",width,JSON.stringify([...signatures.values()]));
      if(width===1280)out.desktop=signatures.size;
      else out.phone=signatures.size;
    }
    matrix[key]=out;
  }
  console.log("CATALOGUE_FRAME_SIGNATURES", JSON.stringify(matrix));
  const body = inside.locator("body");
  await expect(body).toHaveCSS("background-color","rgb(219, 234, 216)");
  await expect(body).toHaveCSS("font-family",/Arial/);
  const logo=inside.getByRole("img",{name:"Synthetic witness mark"});
  await expect(logo).toBeVisible();
  await expect.poll(()=>logo.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBe(40);
  await dialog.getByRole("button",{name:"Original colors",exact:true}).press("Enter");
  await expect(body).toHaveCSS("background-color","rgb(245, 242, 237)");
  await expect(body).toHaveCSS("font-family",/Georgia/);
  await expect(inside.getByRole("img",{name:"Synthetic witness mark"})).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect((await call("LoadWorkspace",id)).design).toEqual(before);
  await page.locator('[data-command="section-library"]').click();
  await category.selectOption("footer");
  await dialog.getByRole("button",{name:"Original colors",exact:true}).press("Enter");
  await expect(inside.locator("body")).toHaveCSS("font-family",/Georgia/);
  await dialog.getByRole("button",{name:"Insert section",exact:true}).click();
  await expect(dialog).toBeHidden();
  const main = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  await expect(main.locator(".section-category-footer").getByRole("img",{name:"Synthetic witness mark"})).toBeVisible();
  await expect(main.locator("body")).toHaveCSS("background-color","rgb(219, 234, 216)");
  await expect(main.locator("body")).toHaveCSS("font-family",/Arial/);
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  const after = (await call("LoadWorkspace",id)).design;
  expect(after.tokens).toEqual(before.tokens);
  expect(after.parts).toEqual(before.parts);
});
```
