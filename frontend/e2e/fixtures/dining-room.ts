import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";

// Fills a project made from the Restaurant starter with a small site of plain
// text pages, so picture tests have an About page whose layout stays the same
// when the starter is redesigned.
export async function useDiningRoom(page: Page) {
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (name: string, ...data: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${name}`]
      .reduce((hash, character) => Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data });
    expect(response.ok(), `${name}: ${response.status()}`).toBe(true);
    return response.json();
  };
  const { design } = await call("LoadWorkspace", project);
  const site = JSON.parse(readFileSync(new URL("./dining-room.json", import.meta.url), "utf8"));
  const receipt = await call("SaveDesign", project, { ...site, revision: design.revision, meta: design.meta });
  expect(receipt.saved, JSON.stringify(receipt.issues)).toBe(true);
  await page.reload();
  await expect(page.getByText("All changes saved")).toBeVisible();
}
