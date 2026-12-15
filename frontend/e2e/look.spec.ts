import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

// Captures Studio's ribbon, tab by tab, for side-by-side review against the
// TemplateToaster reference atlas. Run it with
// STUDIORA_E2E_SPEC=e2e/look.spec.ts go test -tags e2e ./tests/e2e/
// Screenshots go to test-results/look/ (not committed).
test("capture the ribbon for look-and-feel review", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await createProject(page, "Look Review");
  await expect(page.getByText("All changes saved")).toBeVisible();
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const tabs = ribbon.getByRole("tab");
  const count = await tabs.count();
  for (let i = 0; i < count; i++) {
    const tab = tabs.nth(i);
    const name = ((await tab.getAttribute("aria-label")) ?? (await tab.textContent()) ?? `tab-${i}`).trim().toLowerCase();
    await tab.click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/look/${String(i + 1).padStart(2, "0")}-${name.replace(/\W+/g, "-")}.png` });
  }
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/look/98-file.png" });
  await page
    .getByRole("dialog", { name: "File" })
    .getByRole("menuitem", { name: /^Project info/ })
    .click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: "test-results/look/99-file-info.png" });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await page.keyboard.type("colour");
  await page.waitForTimeout(200);
  await page.screenshot({ path: "test-results/look/97-find.png" });
});
