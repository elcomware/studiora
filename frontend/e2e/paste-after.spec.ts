import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("pastes beside a section, keeps anchors single and offers the Editor in the footer", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Paste after");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const heading = canvas.getByRole("heading", { name: "What we do" });
  await heading.click();
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  const anchor = inspector.getByLabel("Anchor (links to #anchor jump here)");
  await anchor.fill("work");
  await expect(canvas.locator("#work")).toHaveCount(1);

  // A name in use stays in its field; the page keeps its last good one.
  await canvas.getByRole("heading", { name: "Why us" }).click();
  await anchor.fill("work");
  await expect(inspector.getByRole("alert")).toContainText("already uses this anchor");
  await expect(canvas.locator("#work")).toHaveCount(1);
  await anchor.fill("why");
  await expect(inspector.getByRole("alert")).toHaveCount(0);
  await expect(canvas.locator("#why")).toHaveCount(1);

  await heading.click();
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Control+Shift+v");
  await expect(heading).toHaveCount(2);
  await expect(canvas.locator("#work")).toHaveCount(1);
  await expect(page.getByText("All changes saved")).toBeVisible();

  const find = page.getByRole("searchbox", { name: "Find a page" });
  await find.fill("about");
  await find.press("Enter");
  await expect(page.locator("button.outline-page[aria-current=page]")).toHaveText("About");
  await page.keyboard.press("Control+v");
  await expect(heading).toHaveCount(1);
  await expect(canvas.locator("#work")).toHaveCount(1);

  await canvas.getByText("Made with Studiora.").click();
  const ribbon = page.getByRole("tablist").filter({ has: page.getByRole("tab", { name: "General", exact: true }) });
  await expect(ribbon.getByRole("tab", { name: "Editor", exact: true })).toBeVisible();
  await expect(ribbon.getByRole("tab", { name: "Footer", exact: true })).toBeVisible();
});
