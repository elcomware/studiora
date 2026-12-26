import { expect, test, type Page } from "@playwright/test";
import { audit } from "./fixtures/audit";
import { createProject } from "./fixtures/create-project";

// The Go tests prove which packs run. Here one answers as if it had passed.
const screen = `export default ({ React, contract }) => {
  const h = React.createElement;
  return function Shop({ project, settings, save }) {
    return h("div", { className: "shop", "data-contract": contract }, h("p", null, project.kind + " " + (settings ? settings.product : "none")),
      h("button", { onClick: () => save({ product: "7" }) }, "Connect"), h("button", { onClick: () => save(null) }, "Disconnect"));
  };
};`;
const extras = (page: Page, panels: object[]) => page.route("**/call/4158329829", (route) => route.fulfill({ json: { permissions: [], panels } }));
const openFile = (page: Page) => page.getByRole("button", { name: "File", exact: true }).click();

test("an add-on keeps settings in the project, and the export says when it is gone", async ({ page }) => {
  await extras(page, [{ id: "shop", name: { en: "Sell it", fr: "Vendre" }, version: "1.0.0", place: "project", styled: false, targets: ["wordpress"], kinds: ["site"] },
    { id: "other", name: { en: "Only for plugins" }, version: "1.0.0", place: "project", styled: false, targets: ["wordpress"], kinds: ["plugin"] }]);
  await page.route("**/add-on/shop/1.0.0/ui.js", (route) => route.fulfill({ contentType: "text/javascript", body: screen }));
  await page.goto("/");
  await createProject(page, "For sale");
  const dialog = page.getByRole("dialog", { name: "Sell it", exact: true });
  await openFile(page);
  await expect(page.getByRole("menuitem", { name: "Only for plugins" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Sell it" }).click();
  await expect(dialog.getByText("site none")).toBeVisible();
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(dialog.getByText("site 7")).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();

  await page.reload();
  await openFile(page);
  await page.getByRole("menuitem", { name: "Sell it" }).click();
  await expect(dialog.getByText("site 7")).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();

  // The app under test has no such add-on.
  await openFile(page);
  await page.getByRole("menuitem", { name: "Export" }).click();
  const exporting = page.getByRole("dialog", { name: /Export/ });
  await exporting.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exporting.getByText(/set up for the add-on "shop", which is not on this computer/)).toBeVisible();
});

test("without the add-on, selling shows a lock and a small note", async ({ page }) => {
  await extras(page, []);
  await page.goto("/");
  await createProject(page, "Not for sale");
  await openFile(page);
  await page.getByRole("menuitem", { name: "Sell with Freemius" }).click();
  const note = page.getByRole("dialog", { name: "Sell with Freemius", exact: true });
  await expect(note).toBeVisible();
  expect((await note.boundingBox())!.height).toBeLessThan(120);
  await audit(page, "a locked entry of the File menu");
  await page.keyboard.press("Escape");
  await expect(note).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: "Sell with Freemius" })).toBeVisible();
});
