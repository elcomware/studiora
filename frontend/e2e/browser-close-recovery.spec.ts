import { expect, test } from "@playwright/test";

test("closing a browser tab cannot silently abandon a pending edit", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("studiora.prefs", JSON.stringify({ autosaveMs: 3000 }));
  });
  // The shared bridge harness simulates the native folder picker. For this
  // case use browser-shell capability and the actual manual path field.
  await page.route("**/call/3966599026", (route) => route.fulfill({ json: { browser: true } }));
  const fixture = await page.request.post("/call/254829273", { data: ["Test project folder"] });
  expect(fixture.ok()).toBe(true);
  const parent = await fixture.json();
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  await page.getByLabel("Project name", { exact: true }).fill("Pending Browser Close");
  await page.getByText("Platform and starter", { exact: true }).click();
  await page.getByLabel("Starting point", { exact: true }).selectOption("simple");
  await page.getByLabel("Server project folder", { exact: true }).fill(parent);
  await page.getByRole("button", { name: "Create and open editor", exact: true }).click();
  await expect(page).toHaveURL(/\/\?studio=/);
  const url = page.url();
  const canvas = page.frameLocator("iframe.canvas");
  await canvas.getByRole("heading", { name: "What we do", exact: true }).click();
  const pending = "A heading written just before closing";
  await page.getByRole("textbox", { name: "Text", exact: true }).fill(pending);
  const disposition = Promise.race([
    page.waitForEvent("dialog", { timeout: 8000 }).then(async (dialog) => {
      expect(dialog.type()).toBe("beforeunload");
      await dialog.dismiss();
      return "stayed";
    }, () => "closed"),
    page.waitForEvent("close", { timeout: 8000 }).then(() => "closed", () => "stayed"),
  ]);
  await page.close({ runBeforeUnload: true });
  expect(await disposition).toBe("stayed");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible({ timeout: 10_000 });
  await page.close({ runBeforeUnload: true });
  const reopened = await page.context().newPage();
  await reopened.goto(url);
  await expect(reopened.frameLocator("iframe.canvas").getByRole("heading", { name: pending, exact: true })).toBeVisible();
});
