import { expect, test, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

const saved = (page: Page) => page.getByText("All changes saved", { exact: true });
const heading = (page: Page, name: string) => page.frameLocator("iframe.canvas").getByRole("heading", { name, exact: true });
const inspectorText = (page: Page) => page.getByRole("textbox", { name: "Text", exact: true });

async function conflict(page: Page, name: string) {
  await page.goto("/");
  await createProject(page, name);
  await expect(saved(page)).toBeVisible();
  const elsewhere = await page.context().newPage();
  await elsewhere.goto(page.url());
  await expect(saved(elsewhere)).toBeVisible();
  await heading(elsewhere, "What we do").click();
  await inspectorText(elsewhere).fill("Heading saved by the other editor");
  await expect(saved(elsewhere)).toBeVisible();

  await heading(page, "What we do").click();
  await inspectorText(page).fill("My unsaved local heading");
  await expect(page.getByRole("status").filter({ hasText: "Changed elsewhere" })).toBeVisible();
  await page.getByRole("button", { name: /^(Reload|Review conflict)$/ }).click();
  const review = page.getByRole("dialog", { name: "Review conflicting edits" });
  await expect(review).toBeVisible();
  return { elsewhere, review };
}

async function history(page: Page) {
  await page.getByRole("button", { name: "File", exact: true }).click();
  const file = page.getByRole("dialog", { name: "File" });
  await file.locator(".file-backstage-sidebar").getByRole("menuitem", { name: "History", exact: true }).click();
  return file;
}

test("choosing the saved revision keeps a durable editable copy of the local draft", async ({ page }) => {
  const { elsewhere, review } = await conflict(page, "Concurrent Revision Recovery");
  await expect(heading(page, "My unsaved local heading")).toBeVisible();
  await review.getByRole("button", { name: "Use saved design" }).click();
  await expect(heading(page, "Heading saved by the other editor")).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(heading(page, "My unsaved local heading")).toBeVisible();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(heading(page, "Heading saved by the other editor")).toBeVisible();
  await expect(saved(page)).toBeVisible();
  await page.reload();
  const file = await history(page);
  await expect(file.getByText("Recovered local draft", { exact: true })).toBeVisible();
  await file.getByRole("button", { name: "Open draft", exact: true }).click();
  await expect(heading(page, "My unsaved local heading")).toBeVisible();
  await expect(page.getByText("Recovered draft. Save to apply.", { exact: true })).toBeVisible();
  await elsewhere.reload();
  await expect(heading(elsewhere, "Heading saved by the other editor")).toBeVisible();
});

test("saving the local draft rechecks the reviewed revision and keeps the other copy", async ({ page }) => {
  const { elsewhere, review } = await conflict(page, "Concurrent Revision Recheck");
  await inspectorText(elsewhere).fill("A later saved revision");
  await expect(saved(elsewhere)).toBeVisible();
  await review.getByRole("button", { name: "Save my draft" }).click();
  await expect(review.getByRole("alert")).toContainText("changed again");
  await expect(heading(page, "My unsaved local heading")).toBeVisible();
  await elsewhere.reload();
  await expect(heading(elsewhere, "A later saved revision")).toBeVisible();
  await review.getByRole("button", { name: "Save my draft" }).click();
  await expect(saved(page)).toBeVisible();
  await elsewhere.reload();
  await expect(heading(elsewhere, "My unsaved local heading")).toBeVisible();
  const file = await history(page);
  await expect(file.getByText("Before replacing the saved design", { exact: true })).toBeVisible();
});

test("a failed recovery write leaves both conflicting versions untouched", async ({ page }) => {
  const { elsewhere, review } = await conflict(page, "Concurrent Recovery Write Failure");
  await page.route("**/call/2166232248", (route) => route.fulfill({
    status: 500,
    json: { message: "Could not write the recovery copy" },
  }), { times: 1 });
  await review.getByRole("button", { name: "Use saved design" }).click();
  await expect(review.getByRole("alert")).toContainText("Could not write the recovery copy");
  await expect(heading(page, "My unsaved local heading")).toBeVisible();
  await elsewhere.reload();
  await expect(heading(elsewhere, "Heading saved by the other editor")).toBeVisible();
});
