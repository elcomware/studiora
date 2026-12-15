import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("optional site strips stay in flow around shared header and footer", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Optional site strips");
  const frame = page.frameLocator("iframe.canvas");
  const top = frame.locator(".studiora-before-header");
  const bottom = frame.locator(".studiora-after-footer");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const region = () => ribbon.getByRole("tab", { name: "Regions" }).click();
  const command = (id: string) => page.locator(`[data-command="${id}"]`);
  const addParagraph = () => page.getByRole("button", { name: "Add Paragraph", exact: true }).click();
  const about = page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: "About", exact: true });

  await expect(top).toHaveCount(0);
  await expect(bottom).toHaveCount(0);
  await region();
  await command("region-before-header").click();
  await expect(ribbon.getByRole("tab", { name: "Elements", exact: true })).toHaveAttribute("aria-selected", "true");
  await addParagraph();
  await expect(top.locator("p")).toHaveCount(1);

  await region();
  await command("region-after-footer").click();
  await addParagraph();
  await expect(bottom.locator("p")).toHaveCount(1);
  await expect(page.getByText("All changes saved")).toBeVisible();

  await about.click();
  await expect(frame.getByRole("heading", { name: "About", exact: true })).toBeVisible();
  await expect(top.locator("p")).toHaveCount(1);
  await expect(bottom.locator("p")).toHaveCount(1);
  await expect.poll(() => bottom.evaluate((strip) => {
    const doc = strip.ownerDocument;
    const win = doc.defaultView!;
    return {
      afterFooter: strip.previousElementSibling?.classList.contains("studiora-footer-region") ?? false,
      beforeHeader: Boolean(doc.querySelector(".studiora-before-header + .part-header")),
      footerGap: Math.round(strip.getBoundingClientRect().top - strip.previousElementSibling!.getBoundingClientRect().bottom),
      viewportGap: Math.round(doc.documentElement.clientHeight - strip.getBoundingClientRect().bottom),
      position: win.getComputedStyle(strip).position,
    };
  })).toEqual({ afterFooter: true, beforeHeader: true, footerGap: 0, viewportGap: 0, position: "static" });

  await region();
  await command("region-hide-after-footer").click();
  await expect(bottom).toHaveCount(0);
  await command("region-after-footer").click();
  await expect(bottom.locator("p")).toHaveCount(1);
  await expect(page.getByText("All changes saved")).toBeVisible();
});
