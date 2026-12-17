import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

const pdf = Buffer.from(readFileSync(new URL("./fixtures/managed-download.pdf.b64", import.meta.url), "utf8"), "base64");

test("keeps a PDF private until chosen and downloads the exact published bytes", async ({page,browser,baseURL}) => {
  await page.goto("/");
  await createProject(page,"PDF download proof");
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
  expect((await rpc("ExportAs","html")).artifacts).toHaveLength(1);
  const guest=await browser.newContext({baseURL,javaScriptEnabled:false,acceptDownloads:true});
  try{
    const exported=await guest.newPage();
    await exported.goto("/__e2e__/download-pdf/");
    const link=exported.getByRole("link",{name:"guide.pdf",exact:true});
    await expect(link).toHaveAttribute("href","downloads/guide.pdf");
    expect((await guest.request.get("/__e2e__/download-pdf/downloads/guide.pdf")).headers()["content-type"]).toBe("application/pdf");
    const [download]=await Promise.all([exported.waitForEvent("download"),link.press("Enter")]);
    expect(download.suggestedFilename()).toBe("guide.pdf");
    const stream=await download.createReadStream();const chunks=[];
    for await(const chunk of stream!) chunks.push(chunk);
    expect(Buffer.concat(chunks)).toEqual(pdf);
    expect((await guest.request.get("/__e2e__/download-pdf/downloads/unselected.pdf")).status()).toBe(404);
  }finally{await guest.close();}
});
