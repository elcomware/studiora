import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

// On a slow computer, Forward can come while Back still saves the project.
test("the browser's Forward returns to Studio however soon it follows Back", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Back and Forward");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 12 });
  for (let round = 0; round < 4; round++) {
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Back and Forward" })).toBeVisible();
    await page.goForward();
    await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 15_000 });
  }
});
