import { expect, type Page } from "@playwright/test";

type Region = "Body" | "Header" | "Footer" | "Slideshow" | "Sidebar";

export async function openRegion(page: Page, region: Region) {
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Regions", exact: true }).click();
  await page.locator(`[data-command="region-open-${region.toLowerCase()}"]`).click();
  await expect(ribbon.getByRole("tab", { name: region, exact: true })).toHaveAttribute("aria-selected", "true");
}
