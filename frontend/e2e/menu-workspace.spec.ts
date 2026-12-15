import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

test("finds and manages a third-level link without opening every form", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Large navigation");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  design.menus![0].items = Array.from({ length: 5 }, (_, i) => ({
    label: `Section ${i + 1}`, page: "home",
    items: Array.from({ length: 5 }, (_, j) => ({
      label: `Group ${i + 1}.${j + 1}`, page: "about",
      items: Array.from({ length: 5 }, (_, k) => ({
        label: `Link ${i + 1}.${j + 1}.${k + 1}`, url: `https://example.com/${i}/${j}/${k}`,
      })),
    })),
  }));
  expect((await call("SaveDesign", project, design)).saved).toBe(true);

  const dialog = page.getByRole("dialog", { name: "Menu items" });
  const openMenu = async () => {
    await page.getByRole("tab", { name: "Menu", exact: true }).click();
    await page.locator('[data-command="menu-editor"]').click();
    await expect(dialog).toBeVisible();
  };
  await page.reload();
  await openMenu();
  const hierarchy = dialog.getByRole("list", { name: "Menu items", exact: true });
  await expect(hierarchy.locator("[data-menu-row]")).toHaveCount(5);
  await expect(dialog.getByRole("textbox", { name: /^Label of / })).toHaveCount(1);
  const expand = hierarchy.getByRole("button", { name: "Expand Section 1" });
  await expand.focus();
  await page.keyboard.press("Space");
  await expect(hierarchy.locator("[data-menu-row]")).toHaveCount(10);
  await expect(dialog.getByRole("textbox", { name: /^Label of / })).toHaveCount(1);
  await hierarchy.getByRole("button", { name: "Section 1", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(hierarchy.getByRole("button", { name: "Group 1.1", exact: true })).toBeFocused();
  await hierarchy.getByRole("button", { name: "Collapse Section 1" }).click();
  await expect(hierarchy.locator("[data-menu-row]")).toHaveCount(5);
  const search = dialog.getByRole("searchbox", { name: "Find a link" });
  await search.fill("Link 3.4.2");
  const link = hierarchy.getByRole("button", { name: "Link 3.4.2", exact: true });
  await expect(link).toBeVisible();
  await expect(hierarchy.getByRole("button", { name: "Section 3", exact: true })).toBeVisible();
  await expect(hierarchy.getByRole("button", { name: "Group 3.4", exact: true })).toBeVisible();
  await expect(hierarchy.getByRole("button", { name: "Section 2", exact: true })).toHaveCount(0);
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("textbox", { name: "Address of Link 3.4.2" })).toHaveValue("https://example.com/2/3/1");
  await expect(dialog.getByRole("navigation", { name: "Current placement" })).toContainText("Section 3");
  await dialog.getByRole("combobox", { name: "Place under" }).selectOption({ label: "Section 2 › Group 2.1" });
  await expect(dialog.getByRole("navigation", { name: "Current placement" })).toContainText("Group 2.1");
  await dialog.getByRole("button", { name: "Move Link 3.4.2 up" }).click();
  await expect(dialog.getByRole("textbox", { name: "Address of Link 3.4.2" })).toHaveValue("https://example.com/2/3/1");
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.reload();
  await openMenu();
  await search.fill("Link 3.4.2");
  await hierarchy.getByRole("button", { name: "Link 3.4.2", exact: true }).click();
  await expect(dialog.getByRole("navigation", { name: "Current placement" })).toContainText("Group 2.1");
  const { design: stored }: { design: Doc } = await call("LoadWorkspace", project);
  expect(stored.menus![0].items![1].items![0].items![4].label).toBe("Link 3.4.2");
  expect(stored.menus![0].items![2].items![3].items!.map(({ label }) => label)).not.toContain("Link 3.4.2");
  await page.setViewportSize({ width: 390, height: 490 });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await dialog.getByRole("textbox", { name: "Label of Link 3.4.2" }).fill("A renamed mobile link");
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "Label of A renamed mobile link" })).toBeInViewport();
});
