import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("the inspector is dragged wider, keeps its width and lays settings side by side", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await createProject(page, "Wide inspector");
  await page.locator("iframe.canvas").contentFrame().getByRole("heading", { name: "What we do" }).click();
  const inspector = page.locator(".inspector");
  await inspector.getByRole("tab", { name: "Appearance" }).click();
  const text = inspector.locator("details.property-section").filter({ has: page.locator("#st-textTransform") });
  if (await text.getAttribute("open") === null) await text.locator("summary").click();
  const handle = page.getByRole("separator", { name: "Resize the inspector" });
  const width = () => inspector.evaluate((el) => Math.round(el.getBoundingClientRect().width));
  const top = async (id: string) => Math.round((await inspector.locator(id).boundingBox())!.y);
  expect(await width()).toBe(300);
  expect(await top("#st-textDecoration")).toBeGreaterThan(await top("#st-textTransform"));

  const grip = (await handle.boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 200);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 - 220, grip.y + 200, { steps: 6 });
  await page.mouse.up();
  expect(await width()).toBe(520);
  expect(await top("#st-textDecoration")).toBe(await top("#st-textTransform"));
  expect(await inspector.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

  // The keyboard moves the same edge, within its limits.
  await expect(handle).toBeFocused();
  await handle.press("ArrowRight");
  expect(await width()).toBe(500);
  await handle.press("Home");
  expect(await width()).toBe(280);
  await handle.press("End");
  expect(await width()).toBe(640);
  await handle.press("ArrowRight");

  await page.reload();
  await expect(handle).toHaveAttribute("aria-valuenow", "620");
  expect(await width()).toBe(620);
  // A small window keeps room for the canvas and gives the width back later.
  await page.setViewportSize({ width: 1000, height: 900 });
  expect(await width()).toBe(450);
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await width()).toBe(620);
  await handle.dblclick();
  expect(await width()).toBe(300);
  await page.getByRole("button", { name: "Fold the inspector" }).click();
  await expect(handle).toHaveCount(0);
});
