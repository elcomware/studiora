import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("native writing checkpoint is private until Review and explicit Save", async ({page}) => {
  await page.context().setExtraHTTPHeaders({"X-Studiora-Writer-Fixture":"yes"});
  await page.goto("/");
  await createProject(page,"Writer Checkpoint Proof");
  const sample = "Unapplied native draft survives a restart";
  const original = "What we do";
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const heading = canvas.getByRole("heading", {name:original, exact:true});
  await expect(heading).toBeVisible();
  await heading.click();
  let writes = 0;
  page.on("request",r=>{if(r.method()==="POST" && new URL(r.url()).pathname.endsWith("/call/2022586983"))writes++;});
  await page.getByRole("button",{name:"Expand editor",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Write and format text"});
  const editor=dialog.getByRole("textbox",{name:"Text",exact:true});
  await editor.fill("Discarded writer fixture");
  await expect(page.locator("[data-private-writer-status]")).toHaveText("Private copy kept on this computer",{timeout:8000});
  await dialog.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(heading).toBeVisible();
  await page.getByRole("button",{name:"Expand editor",exact:true}).click();
  await editor.fill(sample);
  await editor.press("Control+a");
  await dialog.getByRole("button",{name:"Bold",exact:true}).click();
  await editor.press("Control+a");
  await dialog.getByRole("button", { name: "Colour of the selected words", exact: true }).click();
  const palette = dialog.getByRole("group", { name: "Colour of the selected words" });
  await palette.getByRole("button", { name: /^Custom colour:/ }).click();
  await palette.getByRole("textbox", { name: "Hex code", exact: true }).fill("#285179");
  await palette.getByRole("button", { name: "Apply colour", exact: true }).press("Enter");
  await expect(editor.locator("span[data-color]")).toHaveCSS("color", "rgb(40, 81, 121)");
  await expect(page.locator("[data-private-writer-status]")).toHaveText("Private copy kept on this computer",{timeout:8000});
  expect(writes).toBe(0);
  await page.reload();
  await expect(heading).toBeVisible();
  const recovery=page.getByRole("button",{name:"Review recovered writing",exact:true});
  await expect(recovery).toHaveCount(1);
  await recovery.click();
  const review=page.getByRole("dialog",{name:"Recovered writing",exact:true});
  await expect(review.getByRole("textbox",{name:"Recovered text",exact:true})).toHaveValue(sample);
  await review.getByRole("button",{name:"Review on canvas",exact:true}).click();
  await expect(canvas.getByRole("heading",{name:sample,exact:true})).toBeVisible();
  await expect(canvas.getByRole("heading", { name: sample, exact: true }).locator(".has-inline-color")).toHaveCSS("color", "rgb(40, 81, 121)");
  expect(writes).toBe(0);
  await page.getByRole("button",{name:"Save recovered writing",exact:true}).click();
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  expect(writes).toBe(1);
  await expect(page.getByRole("button",{name:"Save recovered writing",exact:true})).toHaveCount(0);
  await page.reload();
  await expect(canvas.getByRole("heading",{name:sample,exact:true})).toBeVisible();
  await expect(canvas.getByRole("heading", { name: sample, exact: true }).locator(".has-inline-color")).toHaveCSS("color", "rgb(40, 81, 121)");
  await expect(recovery).toHaveCount(0);
});

test("a stale writer copy can be read or discarded without overwriting recent work", async ({page}) => {
  await page.context().setExtraHTTPHeaders({"X-Studiora-Writer-Fixture":"yes"});
  await page.goto("/");
  await createProject(page,"Stale Writer Checkpoint");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  await canvas.getByRole("heading",{name:"What we do",exact:true}).click();
  await page.getByRole("button",{name:"Expand editor",exact:true}).click();
  await page.getByRole("dialog",{name:"Write and format text"})
    .getByRole("textbox",{name:"Text",exact:true}).fill("Older unconfirmed draft");
  await expect(page.locator("[data-private-writer-status]")).toHaveText("Private copy kept on this computer",{timeout:8000});
  // A second writer commits the authoritative project via the real Go API.
  await page.evaluate(async () => {
    const call = async (name: string,args: unknown[]) => {
      let hash=2166136261;
      for(const b of new TextEncoder().encode("studiora/internal/presentation/desktop.API."+name)) hash=Math.imul(hash^b,16777619);
      const r=await fetch(`/call/${hash>>>0}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(args)});
      if(!r.ok) throw Error(name);
      return r.json();
    };
    const dir=new URL(location.href).searchParams.get("studio");
    const {design}=await call("LoadWorkspace",[dir]);
    type Node={props?: {text?:string; rich?:string}; children?:Node[]};
    function update(nodes:Node[]):boolean {
      for(const n of nodes){
        if(n.props?.text==="What we do"){n.props.text="Newer saved heading";delete n.props.rich;return true;}
        if(n.children && update(n.children))return true;
      }
      return false;
    }
    if(!update(design.pages.find((p:{home?:boolean})=>p.home).nodes))throw Error("fixture heading not found");
    const reply=await call("SaveDesign",[dir,design]);
    if(!reply.saved)throw Error("save fixture not acknowledged");
  });
  await page.reload();
  const current=canvas.getByRole("heading",{name:"Newer saved heading",exact:true});
  await expect(current).toBeVisible();
  const open=page.getByRole("button",{name:"Review recovered writing",exact:true});
  await open.click();
  const review=page.getByRole("dialog",{name:"Recovered writing",exact:true});
  await expect(review.getByRole("textbox",{name:"Recovered text",exact:true})).toHaveValue("Older unconfirmed draft");
  await expect(review.getByRole("button",{name:"Copy text",exact:true})).toBeEnabled();
  await expect(review.getByRole("button",{name:"Review on canvas",exact:true})).toHaveCount(0);
  await review.getByRole("button",{name:"Discard private copy",exact:true}).click();
  const confirm=page.getByRole("dialog",{name:"Discard this private copy?",exact:true});
  await expect(confirm.getByRole("button",{name:"Keep copy",exact:true})).toBeFocused();
  await confirm.getByRole("button",{name:"Keep copy",exact:true}).click();
  await review.getByRole("button",{name:"Discard private copy",exact:true}).click();
  await confirm.getByRole("button",{name:"Confirm discard",exact:true}).click();
  await expect(open).toHaveCount(0);
  await expect(current).toBeVisible();
  await page.reload();
  await expect(current).toBeVisible();
  await expect(open).toHaveCount(0);
});
