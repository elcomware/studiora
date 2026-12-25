import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("duplicates a page, makes a language version and gives it its own header", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Page Copies");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: [project, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const doc = (await call("LoadWorkspace")).design;
  doc.site = { ...doc.site, locales: [{ tag: "fr", label: "Français" }] };
  expect((await call("SaveDesign", doc)).saved).toBe(true);
  await page.reload();

  const pages = page.locator(".editor-outline-pages");
  await pages.getByRole("button", { name: "About", exact: true }).click();
  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Pages", exact: true }).click();
  await page.locator('[data-command="duplicate-page"]').click();
  await expect(pages.getByRole("button", { name: "About copy", exact: true })).toBeVisible();

  await pages.getByRole("button", { name: "Contact", exact: true }).click();
  await page.locator('[data-command="page-settings"]').click();
  const settings = page.getByRole("dialog", { name: "Page settings" });
  await settings.getByRole("button", { name: "Make the Français version" }).click();
  await expect(settings.getByLabel("Page language", { exact: true })).toHaveValue("fr");
  await settings.getByRole("button", { name: "Give it its own header and footer" }).click();
  await expect(settings.getByRole("button", { name: "Give it its own header and footer" })).toBeDisabled();
  await expect(settings.getByText("All changes saved")).toBeVisible();
  await settings.getByRole("button", { name: "Close", exact: true }).click();

  // The Structure panel and the canvas now show this page's own header.
  const structure = page.locator("#studio-outline-structure-panel");
  await expect(structure.getByRole("button", { name: "Header", exact: true })).toHaveCount(0);
  await structure.getByRole("button", { name: "Header (Contact)", exact: true }).click();
  const saved = (await call("LoadWorkspace")).design;
  const french = saved.pages.find((entry: { language?: string }) => entry.language === "fr");
  expect(french).toMatchObject({ status: "draft", translationOf: "contact" });
  expect(saved.parts).toHaveLength(doc.parts.length + 2);
  const part = saved.parts.find((entry: { id: string; area: string }) => entry.area === "header" && entry.id !== doc.parts.find((p: { area: string }) => p.area === "header").id);
  await expect(page.locator(`[data-outline-path^="part:${part.id}/"]`).first()).toBeVisible();
});
