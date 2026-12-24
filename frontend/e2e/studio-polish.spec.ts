import { expect, test, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

// Every visible large command must show whole words, uncut.
const badLabels = (page: Page) => page.evaluate(() => {
  const bad: string[] = [];
  for (const span of document.querySelectorAll<HTMLElement>(".ribbon-groups .cmd > span:not(.cmd-capability), .ribbon-group-trigger > span")) {
    if (!span.offsetParent || !span.firstChild) continue;
    if (span.scrollHeight > span.clientHeight + 1 && getComputedStyle(span).overflow === "hidden") bad.push(`cut: ${span.textContent}`);
    const text = span.firstChild as Text;
    for (const word of (text.data ?? "").matchAll(/[\p{L}\d]+/gu)) {
      const range = document.createRange();
      range.setStart(text, word.index); range.setEnd(text, word.index + word[0].length);
      if (new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size > 1) bad.push(`split: ${word[0]}`);
    }
  }
  return bad;
});

test("ribbon labels and the bottom bar stay whole in French at 1024 pixels", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  await createProject(page, "Interface étroite");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();

  await page.locator("#tab-content").click();
  await page.locator('[data-command="insert-heading"]').click();
  const tabs = page.getByRole("tablist", { name: "Ruban", exact: true }).getByRole("tab");
  await expect(page.locator("#tab-editor")).toBeVisible();
  expect(new Set(await tabs.evaluateAll(all => all.map(tab => Math.round(tab.getBoundingClientRect().bottom)))).size).toBe(1);
  for (const id of await tabs.evaluateAll(all => all.map(tab => tab.id))) {
    await page.locator(`#${id}`).click();
    await expect.poll(() => badLabels(page), id).toEqual([]);
  }

  // One row, and an icon-only control keeps its name.
  const bar = page.locator(".device-tabs");
  expect((await bar.boundingBox())!.height).toBeLessThan(32);
  await expect(bar.getByRole("button", { name: "Tablette", exact: true })).toBeVisible();
  await expect(bar.getByRole("button", { name: "Règles", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("an insert command shows a short label and keeps its full name", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await createProject(page, "Short labels");
  const tabs = page.getByRole("tablist", { name: "Ribbon", exact: true }).getByRole("tab");
  for (const id of await tabs.evaluateAll(all => all.map(tab => tab.id))) {
    await page.locator(`#${id}`).click();
    await expect.poll(() => badLabels(page), id).toEqual([]);
  }
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  const quote = page.getByRole("button", { name: "Add Quote" });
  await expect(quote).toBeVisible();
  await expect(quote.locator("span").first()).toHaveText("Quote");

  // The bottom bar's flat buttons must not restyle the dialog it opens.
  await page.locator(".device-tabs .canvas-size").click();
  const width = page.getByRole("dialog", { name: "Canvas width", exact: true });
  await expect(width.getByRole("button", { name: "Cancel", exact: true })).toHaveCSS("border-top-width", "1px");
  await page.keyboard.press("Escape");
  await expect(page.locator(".device-tabs .canvas-size")).toBeFocused();
});
