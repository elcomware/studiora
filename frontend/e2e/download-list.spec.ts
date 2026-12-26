import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";
import type { Doc } from "../src/studio/doc";

test.beforeEach(({ page }) => withTools(page));

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNw7wgBAAI9ASRwZc/nAAAAAElFTkSuQmCC", "base64");

test("uploads private files and publishes only the selected download through the real editor", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 1540, height: 940 });
  await page.goto("/");
  await createProject(page, "Download list proof");
  const id = new URL(page.url()).searchParams.get("studio");
  const rpc = async (method: string, ...args: unknown[]) => {
    const hash = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
    const req = await page.request.post(`/call/${hash}`, { data: [id,...args] });
    expect(req.ok()).toBe(true);
    return req.json();
  };
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.getByRole("button", { name: "Add Download list", exact: true }).click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await inspector.getByRole("button", { name: "Choose downloads" }).click();
  const box = page.getByRole("dialog", { name: "Choose downloads" });
  const file = box.locator('input[type="file"]');
  await file.setInputFiles({ name: "School map.png", mimeType: "image/png", buffer: PNG });
  const school = box.getByRole("checkbox", { name: "school-map.png", exact: true });
  await expect(school).toBeVisible();
  await expect(school).not.toBeChecked();
  await file.setInputFiles({ name: "Private proof.png", mimeType: "image/png", buffer: PNG });
  await expect(box.getByRole("checkbox", { name: "private-proof.png", exact: true })).not.toBeChecked();
  await school.check();
  await box.getByRole("button", { name: "Apply selection" }).click();
  await expect(box).toHaveCount(0);
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const list = canvas.locator(".studiora-download-list");
  await expect(list).toContainText("school-map.png");
  await expect(list.getByRole("link")).toHaveCount(0);
  await expect(list).not.toContainText("private-proof.png");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(list).toContainText("No downloads selected.");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(list).toContainText("school-map.png");
  let found = "";
  await expect.poll(async () => {
    const d: Doc = (await rpc("LoadWorkspace")).design;
    const home = d.pages!.find(p => p.home)!;
    found = home.nodes?.find(n => n.type === "download-list")?.props?.downloadSelection ?? "";
    return [d.schema, found];
  }).toEqual([10, '["school-map.png"]']);
  await page.reload();
  await expect(list).toContainText("school-map.png");
  expect((await rpc("ExportAs", "html")).artifacts).toHaveLength(1);
  const guest = await browser.newContext({ baseURL, javaScriptEnabled: false, acceptDownloads: true, viewport: { width: 360, height: 540 } });
  try {
    const exported = await guest.newPage();
    await exported.goto("/__e2e__/download-list/");
    const link = exported.locator(".studiora-download-list").getByRole("link", { name: "school-map.png" });
    await expect(link).toHaveAttribute("href", "downloads/school-map.png");
    const [download] = await Promise.all([exported.waitForEvent("download"), link.press("Enter")]);
    expect(download.suggestedFilename()).toBe("school-map.png");
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream!) chunks.push(chunk);
    expect(Buffer.concat(chunks)).toEqual(PNG);
    expect((await guest.request.get("/__e2e__/download-list/downloads/private-proof.png")).status()).toBe(404);
  } finally { await guest.close(); }
});
