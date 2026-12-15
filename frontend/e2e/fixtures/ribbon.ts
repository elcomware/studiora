import { expect, type Page } from "@playwright/test";

type Region = "Body" | "Header" | "Footer" | "Slideshow" | "Sidebar";

export async function openRegion(page: Page, region: Region) {
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Regions", exact: true }).click();
  await page.locator(`[data-command="region-open-${region.toLowerCase()}"]`).click();
  await expect(ribbon.getByRole("tab", { name: region, exact: true })).toHaveAttribute("aria-selected", "true");
}

// A responsive group can be inline, a compact popover, or nested under
// More groups. Exercise the same entry point in all three presentations.
export async function clickRibbonCommand(page: Page, id: string, group: string) {
  const command = page.locator(`[data-command="${id}"]`);
  if (!await command.isVisible()) {
    const trigger = page.getByRole("button", { name: group, exact: true });
    if (!await trigger.isVisible()) await page.getByRole("button", { name: "More groups", exact: true }).click();
    await trigger.click();
  }
  await command.click();
}
