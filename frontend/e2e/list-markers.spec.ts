import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("cosmetic markers stay editable without changing ordered list numbering", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "List marker practice");
  const iframe = page.locator("iframe.canvas");
  const canvas = iframe.contentFrame();
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  await iframe.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforeMarkers: el.contentDocument }));
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-list"]').click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const tabs = inspector.getByRole("tablist", { name: "Element properties" });
  await tabs.getByRole("tab", { name: "Content", exact: true }).click();
  const marker = inspector.getByRole("combobox", { name: "Marker style" });
  await expect(marker).toHaveCount(0);
  await tabs.getByRole("tab", { name: "Appearance" }).click();
  await marker.selectOption("check");
  const bullets = canvas.locator("ul.list.studiora-marker-check");
  await expect(bullets.getByRole("listitem")).toHaveText(["First point", "Second point"]);
  await expect(bullets.getByRole("listitem").first()).toHaveCSS("list-style-type", '"✓  "');
  await expect(page.getByText("All changes saved")).toBeVisible();

  await tabs.getByRole("tab", { name: "Content", exact: true }).click();
  const ordered = inspector.getByLabel("Numbered", { exact: true });
  await ordered.selectOption("true");
  await inspector.getByLabel("Start at", { exact: true }).fill("7");
  const numbered = canvas.locator("ol.list");
  await expect(numbered).toHaveAttribute("start", "7");
  await expect(numbered.getByRole("listitem").first()).toHaveCSS("list-style-type", "decimal");
  await tabs.getByRole("tab", { name: "Appearance" }).click();
  await expect(marker).toBeDisabled();
  await expect(marker).toHaveValue("check");

  await tabs.getByRole("tab", { name: "Content", exact: true }).click();
  await ordered.selectOption("");
  await expect(bullets).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await iframe.evaluate((el: HTMLIFrameElement & { beforeMarkers?: Document }) =>
    el.beforeMarkers === el.contentDocument,
  )).toBe(true);

  await page.reload();
  await expect(bullets.getByRole("listitem").first()).toHaveCSS("list-style-type", '"✓  "');
});
