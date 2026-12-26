import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("inspects element source and reaches site code without running it in the canvas", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Element Source");
  const iframe = page.locator("iframe.canvas");
  const heading = iframe.contentFrame().getByRole("heading", { name: "What we do" });
  await heading.click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Layout" }).click();
  await inspector.getByRole("textbox", { name: "Width", exact: true }).fill("251px");
  const trigger = inspector.getByRole("button", { name: "View source" });
  await trigger.click();
  const source = page.getByRole("dialog", { name: "Element source" });
  await expect(source.getByRole("textbox", { name: "Element HTML" })).toHaveValue(/<h2[^>]*>What we do<\/h2>/);
  await expect(source.getByRole("textbox", { name: "Element HTML" })).not.toHaveValue(/data-studiora/);
  await source.getByRole("button", { name: "Canvas CSS", exact: true }).click();
  await expect(source.getByRole("textbox", { name: "Canvas CSS" })).toHaveValue(/width: ?251px/);
  await iframe.evaluate((frame: HTMLIFrameElement) => Object.assign(frame, { beforeCode: frame.contentDocument }));
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await source.getByRole("button", { name: "Edit site CSS" }).click();
  await expect(page.locator("#site-css")).toBeFocused();
  await page.locator("#site-css").fill("h2 { letter-spacing: 3px; }");
  await expect(heading).toHaveCSS("letter-spacing", "3px");
  await page.keyboard.press("Escape");
  await trigger.click();
  await source.getByRole("button", { name: "Edit site JavaScript" }).click();
  await expect(page.locator("#site-js")).toBeFocused();
  await page.locator("#site-js").fill("document.body.dataset.siteCode = 'ran';");
  await expect(page.getByRole("dialog").getByText("All changes saved")).toBeVisible();
  await expect(iframe.contentFrame().locator("body")).not.toHaveAttribute("data-site-code");
  expect(await iframe.evaluate((frame: HTMLIFrameElement & { beforeCode?: Document }) =>
    frame.beforeCode === frame.contentDocument,
  )).toBe(true);
  await page.reload();
  await expect(heading).toHaveCSS("letter-spacing", "3px");
  await expect(iframe.contentFrame().locator("body")).not.toHaveAttribute("data-site-code");
  await heading.click();
  await trigger.click();
  await source.getByRole("button", { name: "Custom CSS", exact: true }).click();
  await expect(source.getByRole("textbox", { name: "Custom CSS" })).toHaveValue("h2 { letter-spacing: 3px; }");
  await source.getByRole("button", { name: "Edit site JavaScript" }).click();
  await expect(page.locator("#site-js")).toHaveValue("document.body.dataset.siteCode = 'ran';");
});

test("does not present another element's code when source cannot be loaded", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Unavailable Element Source");
  await page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" }).click();
  await page.route("**/.studiora-canvas.html", async (route) => {
    if (route.request().method() === "POST") await route.fulfill({ status: 422 });
    else await route.continue();
  });
  await page.getByRole("button", { name: "View source" }).click();
  const source = page.getByRole("dialog", { name: "Element source" });
  await expect(source.getByRole("status")).toContainText("No source for this selection");
  await expect(source.getByRole("textbox")).toHaveCount(0);
});
