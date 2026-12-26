import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";
import type { Doc } from "../src/studio/doc";

test.beforeEach(({ page }) => withTools(page));

const pdf = Buffer.from(readFileSync(new URL("./fixtures/managed-download.pdf.b64", import.meta.url), "utf8"), "base64");

test("keeps a PDF private until chosen and downloads the exact published bytes", async ({page,browser,baseURL}) => {
  await page.goto("/");
  await createProject(page,"PDF download proof");
  const inspectList=async()=>{
    await page.frameLocator("iframe.canvas:not(.template-preview-frame)").locator(".studiora-download-list").click();
    await page.getByRole("complementary",{name:"Inspector"}).getByRole("tab",{name:"Content",exact:true}).click();
  };
  const id=new URL(page.url()).searchParams.get("studio");
  const rpc=async(method:string,...args:unknown[])=>{
    const hash=[...`studiora/internal/presentation/desktop.API.${method}`].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
    const result=await page.request.post(`/call/${hash}`,{data:[id,...args]});expect(result.ok()).toBe(true);return result.json();
  };
  await page.getByRole("tab",{name:"Elements",exact:true}).click();
  await page.getByRole("button",{name:"Add Download list",exact:true}).click();
  const inspector=page.getByRole("complementary",{name:"Inspector"});
  await inspector.getByRole("tab",{name:"Content",exact:true}).click();
  await expect.poll(async()=>(await rpc("LoadWorkspace")).design.schema).toBe(10);
  await inspector.getByRole("button",{name:"Choose downloads"}).click();
  const dialog=page.getByRole("dialog",{name:"Choose downloads"});
  await expect(dialog.getByRole("button",{name:"Upload PNG, JPEG or PDF"})).toBeEnabled();
  const file=dialog.locator('input[type="file"]');
  await file.setInputFiles({name:"Guide.pdf",mimeType:"application/pdf",buffer:pdf});
  const guide=dialog.getByRole("checkbox",{name:"guide.pdf",exact:true});
  await expect(guide).not.toBeChecked();
  await file.setInputFiles({name:"Unselected.pdf",mimeType:"application/pdf",buffer:pdf});
  await expect(dialog.getByRole("checkbox",{name:"unselected.pdf",exact:true})).not.toBeChecked();
  const before:Doc=(await rpc("LoadWorkspace")).design;
  expect(before.schema).toBe(10);
  await guide.check();
  await dialog.getByRole("button",{name:"Apply selection"}).click();
  const canvas=page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const list=canvas.locator(".studiora-download-list");
  await expect(list).toContainText("guide.pdf");
  await expect(list).toContainText("PDF");
  await expect(list.getByRole("link")).toHaveCount(0);
  await expect(list).not.toContainText("unselected.pdf");
  await expect.poll(async()=>(await rpc("LoadWorkspace")).design.schema).toBe(13);
  await page.reload();
  await expect(list).toContainText("guide.pdf");
  await inspectList();
  await inspector.getByRole("button",{name:"Choose downloads"}).click();
  await dialog.getByRole("textbox",{name:"Text of the link: guide.pdf"}).fill("The season guide");
  expect((await dialog.locator(".download-picker-row").first().boundingBox())!.height).toBeLessThan(90);
  await dialog.getByRole("button",{name:"Apply selection"}).click();
  await expect(list).toContainText("The season guide");
  await inspector.getByRole("checkbox",{name:"Show the date"}).uncheck();
  await expect(list).not.toContainText("Modified");

  await page.getByRole("tab",{name:"Elements",exact:true}).click();
  await page.getByRole("button",{name:"Add Button",exact:true}).click();
  await inspector.getByRole("tab",{name:"Content",exact:true}).click();
  await inspector.getByRole("group",{name:"…or download"}).getByRole("button",{name:"Choose a file…"}).click();
  const one=page.getByRole("dialog",{name:"Choose a file to download"});
  await one.locator('input[type="file"]').setInputFiles({name:"Map.pdf",mimeType:"application/pdf",buffer:pdf});
  await expect(one.getByRole("radio",{name:"map.pdf",exact:true})).toBeChecked();
  await one.getByRole("button",{name:"Use this file"}).click();
  const buttonNode=async()=>JSON.stringify((await rpc("LoadWorkspace")).design.pages);
  await expect.poll(buttonNode).toContain('"download":"map.pdf"');
  expect(await buttonNode()).not.toContain('"url":"#","download"');
  await inspector.getByRole("checkbox",{name:"Open instead of download"}).check();
  await expect.poll(buttonNode).toContain('"downloadOpen":"true"');
  await inspector.getByRole("checkbox",{name:"Open instead of download"}).uncheck();
  await expect.poll(buttonNode).not.toContain('"downloadOpen"');
  expect((await rpc("ExportAs","html")).artifacts).toHaveLength(1);
  const guest=await browser.newContext({baseURL,javaScriptEnabled:false,acceptDownloads:true});
  try{
    const exported=await guest.newPage();
    await exported.goto("/__e2e__/download-pdf/");
    const link=exported.getByRole("link",{name:"The season guide",exact:true});
    await expect(link).toHaveAttribute("href","downloads/guide.pdf");
    expect((await guest.request.get("/__e2e__/download-pdf/downloads/guide.pdf")).headers()["content-type"]).toBe("application/pdf");
    const [download]=await Promise.all([exported.waitForEvent("download"),link.press("Enter")]);
    expect(download.suggestedFilename()).toBe("guide.pdf");
    const stream=await download.createReadStream();const chunks=[];
    for await(const chunk of stream!) chunks.push(chunk);
    expect(Buffer.concat(chunks)).toEqual(pdf);
    const button=exported.getByRole("link",{name:"Learn more",exact:true}).last();
    await expect(button).toHaveAttribute("href","downloads/map.pdf");
    const [map]=await Promise.all([exported.waitForEvent("download"),button.click()]);
    expect(map.suggestedFilename()).toBe("map.pdf");
    expect((await guest.request.get("/__e2e__/download-pdf/downloads/unselected.pdf")).status()).toBe(404);
  }finally{await guest.close();}
});
