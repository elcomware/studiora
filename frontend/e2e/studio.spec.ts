import { expect, test } from "@playwright/test";

// The M1 path in a real browser engine against the real Go API:
// New Project → Studio → select on the canvas → edit → autosave →
// invalid edit is refused and fixed → add page → undo → Export as.
test("create a website, design it in Studio and export it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Build sites, themes and plugins visually" })).toBeVisible();

  // --- New Project wizard
  await page.getByRole("button", { name: "New project" }).first().click();
  await expect(page.getByRole("radio", { name: /^Website/ })).toBeChecked();
  await expect(page.getByText("Plugins cannot be converted between CMSs.")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByLabel("Project name").fill("E2E Bakery");
  await expect(page.getByText("Folder and slug: e2e-bakery")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();

  await expect(page.getByRole("radio", { name: /^WordPress/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /^Drupal/ })).toBeDisabled();
  await expect(page.getByText("Coming in M8")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByRole("radio", { name: /^Simple business/ }).check();
  await page.getByRole("button", { name: "Next" }).click();

  await expect(page.getByRole("button", { name: "Create project" })).toBeDisabled();
  await page.getByRole("button", { name: "Choose folder…" }).click();
  await expect(page.locator("code", { hasText: "e2e-bakery" })).toBeVisible();
  await page.getByRole("button", { name: "Create project" }).click();

  // --- Project panel
  await expect(page.getByRole("heading", { name: "E2E Bakery" })).toBeVisible();
  await expect(page.getByText("Static HTML")).toBeVisible(); // "Also exports to"
  // --- Studio opens in the same window, in place of the list
  await page.getByRole("button", { name: "Open Studio" }).click();
  await expect(page).toHaveURL(/\/\?studio=/);
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(page.context().pages()).toHaveLength(1);
  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();

  // Click-to-select on the canvas opens the inspector for that node.
  await canvas.getByRole("heading", { name: "What we do" }).click();
  await expect(page.locator(".inspector h3", { hasText: "Heading" })).toBeVisible();
  const text = page.getByRole("textbox", { name: "Text", exact: true });
  await expect(text).toHaveValue("What we do");

  // Edit → autosave → the canvas shows the saved design.
  await text.fill("Fresh bread daily");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Fresh bread daily" })).toBeVisible();

  // An invalid edit is refused with the problem, then fixed.
  await text.fill("");
  await expect(page.getByText("Not saved: fix the problems")).toBeVisible();
  await expect(page.locator(".inspector .banner.error")).toContainText('needs "text"');
  await text.fill("Fresh bread, every morning");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Fresh bread, every morning" })).toBeVisible();

  // Links on the canvas select instead of navigating.
  await canvas.getByRole("link", { name: "Get in touch" }).click();
  await expect(page.locator(".inspector h3", { hasText: "Button" })).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Fresh bread, every morning" })).toBeVisible();

  // Add a page (draft), see it on the canvas, then undo it.
  page.once("dialog", (d) => d.accept("Opening hours"));
  await page.getByRole("button", { name: "+ Add page" }).click();
  await expect(page.locator(".pages").getByText("Opening hours")).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(canvas.getByText("Start writing…")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".pages").getByText("Opening hours")).toHaveCount(0);
  await expect(page.getByText("All changes saved")).toBeVisible();

  // Device widths resize the canvas.
  await page.getByRole("button", { name: "Mobile" }).click();
  await expect(page.locator("iframe.canvas")).toHaveCSS("width", "390px");
  await page.getByRole("button", { name: "Desktop" }).click();

  // --- Export as…
  await page.getByRole("button", { name: "Export as…" }).click();
  const dialog = page.getByRole("dialog", { name: "Export as…" });
  await expect(dialog.getByRole("radio", { name: /^Drupal/ })).toBeDisabled();
  await expect(dialog.getByText("Planned for M8")).toBeVisible();

  await dialog.getByRole("radio", { name: /^Static HTML/ }).check();
  await expect(dialog.getByText("Everything in this project exports to this CMS.")).toBeVisible();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.locator("code", { hasText: "e2e-bakery-html-site-0.1.0.zip" })).toBeVisible();

  await dialog.getByRole("radio", { name: /^WordPress/ }).check();
  await expect(dialog.getByText("What this export leaves out")).toBeVisible();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.locator("code", { hasText: "e2e-bakery-wordpress-theme-0.1.0.zip" })).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);

  // --- Back to the project list, in the same window. An edit made just
  // before leaving is saved first.
  await canvas.getByRole("heading", { name: "Fresh bread, every morning" }).click();
  await text.fill("Fresh bread, every morning");
  await page.getByRole("button", { name: "← Projects" }).click();
  await expect(page.getByRole("heading", { name: "E2E Bakery" })).toBeVisible();
  await expect(page).not.toHaveURL(/studio=/);

  // The browser's Back and Forward move between the list and Studio too.
  await page.getByRole("button", { name: "Open Studio" }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "E2E Bakery" })).toBeVisible();
  await page.goForward();
  await expect(page.getByText("All changes saved")).toBeVisible();

  // A reload stays in Studio, and "← Projects" still returns to the list.
  await page.reload();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.getByRole("button", { name: "← Projects" }).click();
  await expect(page.getByRole("heading", { name: "E2E Bakery" })).toBeVisible();
  expect(page.context().pages()).toHaveLength(1);
});
