import { expect, test, type Locator, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

async function drag(page: Page, from: Locator, to: Locator, vertical = 0.5) {
  await expect(from).toBeVisible();
  await expect(to).toBeVisible();
  const a = (await from.boundingBox())!, b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 2, { steps: 4 });
  const x = b.x + b.width / 2, y = b.y + b.height * vertical;
  await page.mouse.move(x, y, { steps: 18 });
  await page.mouse.move(x + 1, y + 1);
  await page.mouse.up();
}

test("moves a block by keyboard and by dragging between canvas and outline without a reload", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Move Elements");
  const frame = page.locator("iframe.canvas");
  const canvas = frame.contentFrame();
  const outline = page.locator(".editor-page-structure");
  const first = canvas.locator('[data-studiora="page:home/0/0"]');
  const second = canvas.locator('[data-studiora="page:home/0/1"]');
  const selected = canvas.getByRole("heading", { name: "What we do" });
  await selected.click();
  await expect(selected).toHaveAttribute("data-studiora-selected", "");
  await frame.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforeMove: el.contentDocument }));

  const outlineMove = outline.getByRole("button", { name: "Move to…" });
  await outlineMove.focus();
  await outlineMove.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Move to…" });
  const destination = dialog.getByLabel("Destination");
  await expect(destination).toBeFocused();
  const option = destination.getByRole("option", { name: /^Inside 1\.2 · Column$/ });
  await destination.selectOption((await option.getAttribute("value"))!);
  await dialog.getByRole("button", { name: "Move element", exact: true }).press("Enter");
  await expect(second.getByRole("heading", { name: "What we do" })).toBeVisible();
  await expect(first.getByRole("heading", { name: "What we do" })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(first.getByRole("heading", { name: "What we do" })).toBeVisible();

  await selected.click();
  const canvasMove = page.getByRole("group", { name: "Selected element actions" }).getByRole("button", { name: "Move to…" });
  const outlineColumn = outline.locator('[data-outline-path="page:home/0/1"]').locator("..");
  await drag(page, canvasMove, outlineColumn);
  await expect(second.getByRole("heading", { name: "What we do" })).toBeVisible();
  await expect(first.getByRole("heading", { name: "What we do" })).toHaveCount(0);
  await expect(selected).toHaveAttribute("data-studiora-selected", "");

  const sibling = first.getByText("Describe your main service.", { exact: true });
  await drag(page, outlineMove, sibling, 0.17);
  await expect(first.getByRole("heading", { name: "What we do" })).toBeVisible();
  await expect(second.getByRole("heading", { name: "What we do" })).toHaveCount(0);
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await frame.evaluate((el: HTMLIFrameElement & { beforeMove?: Document }) => el.contentDocument === el.beforeMove)).toBe(true);
});
