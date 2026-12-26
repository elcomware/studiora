import { expect, test, type Page } from "@playwright/test";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

async function openBrowserProject(page: Page, name: string) {
  await page.addInitScript(() => {
    localStorage.setItem("studiora.prefs", JSON.stringify({ autosaveMs: 3000 }));
  });
  // The shared bridge harness simulates the native folder picker. For this
  // case use browser-shell capability and the actual manual path field.
  await page.route("**/call/3966599026", (route) => route.fulfill({ json: { browser: true } }));
  const fixture = await page.request.post("/call/254829273", { data: ["Test project folder"] });
  expect(fixture.ok()).toBe(true);
  const parent = await fixture.json();
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  await page.getByLabel("Project name", { exact: true }).fill(name);
  await page.getByRole("radio", { name: "Basic site", exact: true }).check();
  await page.getByLabel("Server project folder", { exact: true }).fill(parent);
  await page.getByRole("button", { name: "Create and open editor", exact: true }).click();
  await expect(page).toHaveURL(/\/\?studio=/);
}

test("closing a browser tab cannot silently abandon a pending edit", async ({ page }) => {
  await openBrowserProject(page, "Pending Browser Close");
  const url = page.url();
  const canvas = page.frameLocator("iframe.canvas");
  await canvas.getByRole("heading", { name: "What we do", exact: true }).click();
  const pending = "A heading written just before closing";
  await page.getByRole("textbox", { name: "Text", exact: true }).fill(pending);
  const disposition = Promise.race([
    page.waitForEvent("dialog", { timeout: 8000 }).then(async (dialog) => {
      expect(dialog.type()).toBe("beforeunload");
      await dialog.dismiss();
      return "stayed";
    }, () => "closed"),
    page.waitForEvent("close", { timeout: 8000 }).then(() => "closed", () => "stayed"),
  ]);
  await page.close({ runBeforeUnload: true });
  expect(await disposition).toBe("stayed");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible({ timeout: 10_000 });
  await page.close({ runBeforeUnload: true });
  const reopened = await page.context().newPage();
  await reopened.goto(url);
  await expect(reopened.frameLocator("iframe.canvas").getByRole("heading", { name: pending, exact: true })).toBeVisible();
});


test("confirming tab close preserves a pending edit even if the server cannot save", async ({ page }) => {
  await openBrowserProject(page, "Interrupted Browser Close");
  const url = page.url();
  const context = page.context();
  const canvas = page.frameLocator("iframe.canvas");
  await canvas.getByRole("heading", { name: "What we do", exact: true }).click();
  const dir = new URL(url).searchParams.get("studio");
  expect(dir).toBeTruthy();
  expect((await page.request.post("/__e2e__/save-gate", { data: { dir, block: true } })).ok()).toBe(true);
  await page.getByRole("textbox", { name: "Text", exact: true }).fill("The unsent browser draft");
  page.once("dialog", (dialog) => dialog.accept());
  const closed = page.waitForEvent("close");
  await page.close({ runBeforeUnload: true });
  await closed;
  const reopened = await context.newPage();
  await reopened.route("**/call/3966599026", (route) => route.fulfill({ json: { browser: true } }));
  await reopened.goto(url);
  const readSaved = async () => JSON.stringify((await (await reopened.request.post("/call/1548551897", { data: [dir] })).json()).design);
  expect(await readSaved()).toContain("What we do");
  expect(await readSaved()).not.toContain("The unsent browser draft");
  const recover = reopened.getByRole("button", { name: "Review browser recovery drafts", exact: true });
  await expect(recover).toBeVisible();
  await recover.click();
  await reopened.getByRole("dialog", { name: "Browser recovery drafts" }).getByRole("button", { name: "Open draft" }).click();
  await expect(reopened.getByText("Recovered draft. Save to apply.", { exact: true })).toBeVisible();
  expect((await reopened.request.post("/__e2e__/save-gate", { data: { dir, block: false } })).ok()).toBe(true);
  const recoveredHeading = reopened.frameLocator("iframe.canvas").getByRole("heading", { name: "The unsent browser draft", exact: true });
  await recoveredHeading.click();
  await reopened.clock.install();
  await reopened.getByRole("textbox", { name: "Text", exact: true }).fill("The revised recovery draft");
  await reopened.clock.runFor(1600);
  await expect(reopened.getByText("Recovered draft. Save to apply.", { exact: true })).toBeVisible();
  expect(await readSaved()).toContain("What we do");
  await reopened.keyboard.press("Control+s");
  await reopened.clock.runFor(50);
  await expect(reopened.getByText("All changes saved", { exact: true })).toBeVisible();
  await reopened.reload();
  expect(await readSaved()).toContain("The revised recovery draft");
  await expect(reopened.getByRole("button", { name: "Review browser recovery drafts", exact: true })).toHaveCount(0);
});

test("closing the browser with unapplied expanded writing keeps a recoverable copy", async ({ page }) => {
  await openBrowserProject(page, "Expanded Writer Recovery");
  const url = page.url();
  const dir = new URL(url).searchParams.get("studio");
  const context = page.context();
  await page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do", exact: true }).click();
  await page.getByRole("button", { name: "Expand editor", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Write and format text" });
  await dialog.getByRole("textbox", { name: "Text", exact: true }).fill("Text left in the expanded writer");
  page.once("dialog", (message) => message.accept());
  const closed = page.waitForEvent("close");
  await page.close({ runBeforeUnload: true });
  await closed;
  const reopened = await context.newPage();
  await reopened.route("**/call/3966599026", (route) => route.fulfill({ json: { browser: true } }));
  await reopened.goto(url);
  const saved = async () => JSON.stringify((await (await reopened.request.post("/call/1548551897", { data: [dir] })).json()).design);
  expect(await saved()).toContain("What we do");
  expect(await saved()).not.toContain("Text left in the expanded writer");
  await reopened.getByRole("button", { name: "Review browser recovery drafts", exact: true }).click({ timeout: 8000 });
  await reopened.getByRole("dialog", { name: "Browser recovery drafts" }).getByRole("button", { name: "Open draft" }).click();
  await expect(reopened.frameLocator("iframe.canvas").getByRole("heading", { name: "Text left in the expanded writer", exact: true })).toBeVisible();
  await expect(reopened.getByText("Recovered draft. Save to apply.", { exact: true })).toBeVisible();
});

test("leaving Studio shows a pending save and offers safe recovery after a failed write", async ({ page }) => {
  await openBrowserProject(page, "Exit Save Feedback");
  const url = page.url();
  const expected = "A complete draft that must stay recoverable";
  await page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do", exact: true }).click();
  const textbox = page.getByRole("textbox", { name: "Text", exact: true });
  const endpoint = "**/call/2022586983";
  let requestStarted!: () => void;
  let release!: () => void;
  const started = new Promise<void>((resolve) => { requestStarted = resolve; });
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(endpoint, async (route) => {
    requestStarted();
    await held;
    await route.abort("failed");
  }, { times: 1 });
  await textbox.fill(expected);
  await page.getByRole("button", { name: "← Projects", exact: true }).click();
  try {
    await started;
    await expect(page.getByRole("status").filter({ hasText: "Saving before leaving Studio…" })).toBeVisible({ timeout: 1_000 });
  } finally {
    release();
  }
  const recovery = page.getByRole("alertdialog", { name: /Some edits could not be saved/ });
  await expect(recovery).toBeVisible({ timeout: 1_500 });
  await recovery.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page).toHaveURL(url);
  await expect(textbox).toHaveText(expected);
  await textbox.press("Control+s");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: expected, exact: true })).toBeVisible();
});

test("if the close recovery copy cannot be written, Studio stays open with the full edit", async ({ page }) => {
  await openBrowserProject(page, "Close Recovery Write Failure");
  const url = page.url();
  const dir = new URL(url).searchParams.get("studio");
  const expected = "Retained even when the recovery write fails";
  await page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do", exact: true }).click();
  const textbox = page.getByRole("textbox", { name: "Text", exact: true });
  const gate = (block: boolean) => page.request.post("/__e2e__/save-gate", { data: { dir, block } });
  expect((await gate(true)).ok()).toBe(true);
  await page.route("**/call/2166232248", (route) => route.abort("failed"), { times: 1 });
  await textbox.fill(expected);
  await page.getByRole("button", { name: "← Projects", exact: true }).click();
  await page.getByRole("alertdialog", { name: /Some edits could not be saved/ })
    .getByRole("button", { name: "Keep draft and leave", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Could not keep a recovery copy. Studio is still open and your edits are here." })).toBeVisible();
  await expect(page).toHaveURL(url);
  await expect(textbox).toHaveText(expected);
  const disk = await page.request.post("/call/1548551897", { data: [dir] });
  expect(JSON.stringify((await disk.json()).design)).not.toContain(expected);
  expect((await gate(false)).ok()).toBe(true);
  await textbox.press("Control+s");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: expected, exact: true })).toBeVisible();
});

test("recover a versioned published-pages draft without committing it before Save", async ({ page }) => {
  await openBrowserProject(page, "Versioned Browser Close");
  const url=page.url(), dir=new URL(url).searchParams.get("studio"), context=page.context();
  expect(dir).toBeTruthy();
  const read=async (p:Page)=> (await (await p.request.post("/call/1548551897",{data:[dir]})).json()).design;
  await page.keyboard.press("Control+k");
  const search=page.getByRole("dialog",{name:"Find a command",exact:true}).getByRole("searchbox");
  await search.fill("Published pages list");
  await expect(page.getByRole("option",{name:/^Add Published pages list/})).toBeVisible();
  await search.press("Enter");
  await expect(page.getByLabel("Item badge",{exact:true})).toBeVisible();
  await page.keyboard.press("Control+s");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  expect((await read(page)).schema).toBe(16);
  await page.reload();
  await page.getByRole("button",{name:"Published pages list",exact:true}).click();
  const badge="Kept in browser, not yet on disk";
  expect((await page.request.post("/__e2e__/save-gate",{data:{dir,block:true}})).ok()).toBe(true);
  await page.getByLabel("Item badge",{exact:true}).fill(badge);
  page.once("dialog",dialog=>dialog.accept());
  const closed=page.waitForEvent("close");
  await page.close({runBeforeUnload:true});
  await closed;

  const reopened=await context.newPage();
  await reopened.route("**/call/3966599026",route=>route.fulfill({json:{browser:true}}));
  await reopened.goto(url);
  expect(JSON.stringify(await read(reopened))).not.toContain(badge);
  await reopened.getByRole("button",{name:"Review browser recovery drafts",exact:true}).click({timeout:8000});
  await reopened.getByRole("dialog",{name:"Browser recovery drafts"}).getByRole("button",{name:"Open draft",exact:true}).click();
  await expect(reopened.getByText("Recovered draft. Save to apply.",{exact:true})).toBeVisible();
  await expect(reopened.frameLocator("iframe.canvas").locator(".published-page-list-badge").first()).toHaveText(badge);
  expect(JSON.stringify(await read(reopened))).not.toContain(badge);
  expect((await reopened.request.post("/__e2e__/save-gate",{data:{dir,block:false}})).ok()).toBe(true);
  await reopened.keyboard.press("Control+s");
  await expect(reopened.getByText("All changes saved",{exact:true})).toBeVisible();
  expect(JSON.stringify(await read(reopened))).toContain(badge);
  await reopened.reload();
  await expect(reopened.getByRole("button",{name:"Review browser recovery drafts",exact:true})).toHaveCount(0);
});

test("recovers a fixed-colour project draft after an interrupted browser close", async ({ page }) => {
  await openBrowserProject(page, "Fixed Divider Recovery");
  const url = page.url();
  const dir = new URL(url).searchParams.get("studio");
  const context = page.context();
  expect(dir).toBeTruthy();
  const read = async (target: Page) => {
    const response = await target.request.post("/call/1548551897", { data: [dir] });
    expect(response.ok()).toBe(true);
    return (await response.json()).design;
  };
  const gate = (target: Page, block: boolean) => target.request.post("/__e2e__/save-gate", { data: { dir, block } });
  const saved = await read(page);
  saved.pages[0].nodes.push({ type: "separator", props: {
    dividerKind: "line", dividerStyle: "double", dividerFixedColor: "#2c3c76", anchor: "fixed-recovery",
  } });
  const result = await page.request.post("/call/2022586983", { data: [dir, saved] });
  expect(result.ok()).toBe(true);
  expect((await result.json()).saved).toBe(true);
  expect((await read(page)).schema).toBe(17);

  await page.reload();
  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.locator("#fixed-recovery")).toHaveCSS("border-top-color", "rgb(44, 60, 118)");
  await canvas.getByRole("heading", { name: "What we do", exact: true }).click();
  const pending = "Fixed-colour project recovered from this browser";
  expect((await gate(page, true)).ok()).toBe(true);
  await page.getByRole("textbox", { name: "Text", exact: true }).fill(pending);
  page.once("dialog", dialog => dialog.accept());
  const closed = page.waitForEvent("close");
  await page.close({ runBeforeUnload: true });
  await closed;

  const reopened = await context.newPage();
  await reopened.route("**/call/3966599026", route => route.fulfill({ json: { browser: true } }));
  await reopened.goto(url);
  expect(JSON.stringify(await read(reopened))).not.toContain(pending);
  const review = reopened.getByRole("button", { name: "Review browser recovery drafts", exact: true });
  await review.click({ timeout: 8000 });
  await reopened.getByRole("dialog", { name: "Browser recovery drafts" })
    .getByRole("button", { name: "Open draft", exact: true }).click();
  await expect(reopened.getByText("Recovered draft. Save to apply.", { exact: true })).toBeVisible();
  const recoveredCanvas = reopened.frameLocator("iframe.canvas");
  await expect(recoveredCanvas.getByRole("heading", { name: pending, exact: true })).toBeVisible();
  await expect(recoveredCanvas.locator("#fixed-recovery")).toHaveCSS("border-top-color", "rgb(44, 60, 118)");
  expect(JSON.stringify(await read(reopened))).not.toContain(pending);

  expect((await gate(reopened, false)).ok()).toBe(true);
  await reopened.keyboard.press("Control+s");
  await expect(reopened.getByText("All changes saved", { exact: true })).toBeVisible();
  await reopened.reload();
  await expect(recoveredCanvas.getByRole("heading", { name: pending, exact: true })).toBeVisible();
  await expect(recoveredCanvas.locator("#fixed-recovery")).toHaveCSS("border-top-color", "rgb(44, 60, 118)");
  await expect(review).toHaveCount(0);
  expect((await read(reopened)).schema).toBe(17);
});

test("recovers a pending shared-divider style and both linked rules as one browser draft", async ({ page }) => {
  await openBrowserProject(page, "Shared Divider Recovery");
  const url=page.url(), dir=new URL(url).searchParams.get("studio"), context=page.context();
  expect(dir).toBeTruthy();
  const read=async (tab:Page)=>(await (await tab.request.post("/call/1548551897",{data:[dir]})).json()).design;
  const gate=(tab:Page,block:boolean)=>tab.request.post("/__e2e__/save-gate",{data:{dir,block}});
  const design=await read(page);
  design.dividerStyles=[{id:"recovered-rule",name:"Original shared title",style:"dashed",thickness:"3px"}];
  for(const anchor of ["recovered-a","recovered-b"]) design.pages[0].nodes.push({type:"separator",props:{
    anchor,dividerKind:"line",dividerStyleRef:"recovered-rule",dividerStyle:"dashed",borderWidth:"3px",
  }});
  expect((await (await page.request.post("/call/2022586983",{data:[dir,design]})).json()).saved).toBe(true);
  expect((await read(page)).schema).toBe(19);
  await page.reload();
  const canvas=page.frameLocator("iframe.canvas");
  const first=canvas.locator("#recovered-a");
  await expect(first).toHaveCSS("border-top-style","dashed");
  const path=await first.getAttribute("data-studiora");
  await page.locator(`[data-outline-path="${path}"]`).press("Enter");
  await page.getByRole("tab",{name:"Elements",exact:true}).click();
  await page.locator('[data-command="divider-gallery"]').press("Enter");
  const gallery=page.getByRole("dialog",{name:"Dividers gallery",exact:true});
  await expect(gallery.getByText("Linked placements: 2",{exact:true})).toBeVisible();
  expect((await gate(page,true)).ok()).toBe(true);
  await gallery.getByRole("textbox",{name:"Style name",exact:true}).fill("Recovered shared title");
  await gallery.getByRole("combobox",{name:"Line style",exact:true}).selectOption("double");
  await gallery.getByRole("button",{name:"Update linked dividers",exact:true}).press("Enter");
  await expect(first).toHaveCSS("border-top-style","double");
  page.once("dialog",dialog=>dialog.accept());
  const closed=page.waitForEvent("close");
  await page.close({runBeforeUnload:true});
  await closed;

  const reopened=await context.newPage();
  await reopened.route("**/call/3966599026",route=>route.fulfill({json:{browser:true}}));
  await reopened.goto(url);
  const stored=async ()=>(await read(reopened)).dividerStyles[0];
  expect(await stored()).toMatchObject({name:"Original shared title",style:"dashed"});
  const review=reopened.getByRole("button",{name:"Review browser recovery drafts",exact:true});
  await review.click({timeout:8000});
  await reopened.getByRole("dialog",{name:"Browser recovery drafts"})
    .getByRole("button",{name:"Open draft",exact:true}).click();
  await expect(reopened.getByText("Recovered draft. Save to apply.",{exact:true})).toBeVisible();
  const result=reopened.frameLocator("iframe.canvas");
  for(const a of ["recovered-a","recovered-b"]) await expect(result.locator("#"+a)).toHaveCSS("border-top-style","double");
  expect(await stored()).toMatchObject({name:"Original shared title",style:"dashed"});
  expect((await gate(reopened,false)).ok()).toBe(true);
  await reopened.keyboard.press("Control+s");
  await expect(reopened.getByText("All changes saved",{exact:true})).toBeVisible();
  await reopened.reload();
  await expect(review).toHaveCount(0);
  expect(await stored()).toMatchObject({name:"Recovered shared title",style:"double"});
  for(const a of ["recovered-a","recovered-b"]) await expect(result.locator("#"+a)).toHaveCSS("border-top-style","double");
});
