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

test("palette and relative marker size do not restyle list copy or renumber an ordered list", async ({ page }) => {
  await page.setViewportSize({width:1366,height:900});
  await page.goto("/");
  await createProject(page, "Independent marker appearance");
  await page.getByRole("tab", {name:"Elements",exact:true}).click();
  await page.locator('[data-command="insert-list"]').click();
  const inspector = page.getByRole("complementary", {name:"Inspector"});
  const tabs = inspector.getByRole("tablist", {name:"Element properties"});
  await tabs.getByRole("tab", {name:"Appearance",exact:true}).click();
  const colour = inspector.getByRole("combobox", {name:"Marker colour",exact:true});
  const size = inspector.getByRole("combobox", {name:"Marker size",exact:true});
  await colour.selectOption("accent");
  await size.selectOption("large");
  const canvas = page.frameLocator("iframe.canvas");
  const styled = canvas.locator("ul.studiora-marker-color-accent.studiora-marker-size-large");
  const actual = (item: Element) => {
    const text = getComputedStyle(item), marker = getComputedStyle(item, "::marker");
    return {textColor:text.color, textSize:parseFloat(text.fontSize), markerColor:marker.color, markerSize:parseFloat(marker.fontSize)};
  };
  const content = styled.getByRole("listitem").first();
  await expect(content).toBeVisible();
  const css = await content.evaluate(actual);
  expect(css.markerColor).toBe("rgb(56, 88, 233)");
  expect(css.textColor).not.toBe(css.markerColor);
  expect(css.markerSize).toBeCloseTo(css.textSize * 1.25, 1);
  await tabs.getByRole("tab", {name:"Content",exact:true}).click();
  await inspector.getByLabel("Numbered", {exact:true}).selectOption("true");
  await inspector.getByLabel("Start at", {exact:true}).fill("7");
  const numbered = canvas.locator("ol.studiora-marker-color-accent.studiora-marker-size-large");
  await expect(numbered).toHaveAttribute("start","7");
  await expect(numbered.getByRole("listitem").first()).toHaveCSS("list-style-type","decimal");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(numbered).toHaveAttribute("start","7");
  expect((await numbered.getByRole("listitem").first().evaluate(actual)).markerColor).toBe(css.markerColor);
});
