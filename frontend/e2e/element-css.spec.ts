import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("applies scoped CSS and responsive positioning to just the selected box", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Element CSS");
  const shell = page.locator("iframe.canvas");
  const canvas = shell.contentFrame();
  const heading = canvas.getByRole("heading", { name: "What we do", exact: true });
  const neighbour = canvas.getByRole("heading", { name: "Why us", exact: true });
  await heading.click();
  await shell.evaluate((iframe: HTMLIFrameElement) => Object.assign(iframe, { beforeStyle: iframe.contentDocument }));
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  await inspector.getByRole("button", { name: "Advanced CSS…", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Advanced CSS" });
  const code = dialog.getByRole("textbox", { name: "CSS declarations", exact: true });
  const apply = dialog.getByRole("button", { name: "Apply CSS", exact: true });
  await code.fill("body { opacity: .2 }");
  await expect(apply).toBeDisabled();
  await expect(heading).toHaveCSS("opacity", "1");
  await code.fill("opacity: .7; letter-spacing: 3px;");
  await apply.click();
  await expect(heading).toHaveCSS("opacity", "0.7");
  await expect(heading).toHaveCSS("letter-spacing", "3px");
  await expect(neighbour).toHaveCSS("opacity", "1");

  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.getByText("Positioning", { exact: true }).click();
  await inspector.getByLabel("Position", { exact: true }).selectOption("relative");
  await inspector.getByRole("textbox", { name: "Left offset", exact: true }).fill("-12");
  await inspector.getByRole("textbox", { name: "Stacking order", exact: true }).fill("3");
  await expect(heading).toHaveCSS("position", "relative");
  await expect(heading).toHaveCSS("left", "-12px");
  await expect(heading).toHaveCSS("z-index", "3");
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile", exact: true }).click();
  await inspector.locator('[data-breakpoint="mobile"]').click();
  await inspector.locator('[id="st-offsetLeft@mobile"]').fill("8px");
  await expect(heading).toHaveCSS("left", "8px");
  await page.locator(".device-tabs").getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(heading).toHaveCSS("left", "-12px");
  expect(await shell.evaluate((iframe: HTMLIFrameElement & { beforeStyle?: Document }) =>
    iframe.beforeStyle === iframe.contentDocument,
  )).toBe(true);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(heading).toHaveCSS("opacity", "0.7");
  await expect(heading).toHaveCSS("left", "-12px");
});
