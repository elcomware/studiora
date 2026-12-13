import { expect, test } from "@playwright/test";

// Captures Studio's ribbon, tab by tab, for side-by-side review against the
// TemplateToaster reference atlas. Run it with
// STUDIORA_E2E_SPEC=e2e/look.spec.ts go test -tags e2e ./tests/e2e/
// Screenshots go to test-results/look/ (not committed).
test("capture the ribbon for look-and-feel review", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Project name").fill("Look Review");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.screenshot({ path: "test-results/look/00-gallery.png" });
  await page.getByRole("radio", { name: /^Simple business/ }).check();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Choose folder…" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Open Studio" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const tabs = ribbon.getByRole("tab");
  const count = await tabs.count();
  for (let i = 1; i < count; i++) {
    const tab = tabs.nth(i);
    const name = ((await tab.getAttribute("aria-label")) ?? (await tab.textContent()) ?? `tab-${i}`).trim().toLowerCase();
    await tab.click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/look/${String(i).padStart(2, "0")}-${name.replace(/\W+/g, "-")}.png` });
  }
  await ribbon.getByRole("tab", { name: /file/i }).first().click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/look/99-file.png" });
});
