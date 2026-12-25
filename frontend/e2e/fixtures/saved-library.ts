import { expect, type Page } from "@playwright/test";
import type { DNode, Doc } from "../../src/studio/doc";
import { createProject } from "./create-project";
import { clickRibbonCommand } from "./ribbon";

export async function exerciseSavedLibraryBrowsing({ page }: { page: Page }) {
  await page.setViewportSize({ width: 1700, height: 960 });
  await page.goto("/");
  await createProject(page, "Saved library search");
  const canvas = page.frameLocator("iframe.canvas");
  const save = async (source: string, name: string) => {
    await canvas.getByRole("heading", { name: source, exact: true }).click();
    await page.getByRole("tab", { name: "Format", exact: true }).click();
    await clickRibbonCommand(page, "library-save", "Clipboard");
    const prompt = page.getByRole("dialog", { name: "Name this section" });
    await prompt.getByRole("textbox").fill(name);
    await prompt.getByRole("button", { name: "Save to library", exact: true }).click();
    await expect(prompt).toHaveCount(0);
  };
  await save("What we do", "Élan Support");
  await save("Why us", "Opening Hours");
  const open = async () => {
    await page.getByRole("tab", { name: "Components", exact: true }).click();
    await clickRibbonCommand(page, "library", "Site parts");
  };
  await open();
  const dialog = page.getByRole("dialog", { name: "Library", exact: true });
  const list = dialog.getByRole("list", { name: "Saved sections", exact: true });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  const search = dialog.getByRole("searchbox", { name: "Search saved sections" });
  await search.fill("support elan", { timeout: 4000 });
  const entry = list.getByRole("listitem").filter({ hasText: "Élan Support" });
  await expect(entry).toBeVisible();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await entry.getByRole("button", { name: "Favourite Élan Support", exact: true }).click();
  await expect(entry.getByRole("button", { name: "Favourite Élan Support", exact: true })).toHaveAttribute("aria-pressed", "true");
  await search.fill("nothing here");
  await expect(dialog.getByRole("status")).toContainText("No matching saved sections");
  await search.fill("");
  await dialog.getByRole("button", { name: "Favourites", exact: true }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await dialog.getByRole("button", { name: "Recently inserted", exact: true }).click();
  await expect(dialog.getByRole("status")).toHaveText("Nothing has been inserted from this library on this computer yet.");
  await dialog.getByRole("button", { name: "All saved sections", exact: true }).click();
  await entry.getByRole("button", { name: "Insert", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(canvas.getByRole("heading", { name: "What we do", exact: true })).toHaveCount(2);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();

  await open();
  await dialog.getByRole("button", { name: "Recently inserted", exact: true }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(entry).toBeVisible();
  await dialog.getByRole("button", { name: "Favourites", exact: true }).click();
  await expect(entry.getByRole("button", { name: "Favourite Élan Support", exact: true })).toHaveAttribute("aria-pressed", "true");
  await entry.getByRole("button", { name: "Delete Élan Support", exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  await confirm.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog.getByRole("status")).toHaveText("No saved sections match this view.");
  await dialog.getByRole("button", { name: "Recently inserted", exact: true }).click();
  await expect(dialog.getByRole("status")).toHaveText("Nothing has been inserted from this library on this computer yet.");
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(canvas.getByRole("heading", { name: "What we do", exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  await page.getByRole("tab", { name: "Composants", exact: true }).click();
  await clickRibbonCommand(page, "library", "Parties du site");
  const french = page.getByRole("dialog", { name: "Bibliothèque", exact: true });
  await expect(french.getByRole("searchbox", { name: "Rechercher des sections enregistrées" })).toBeVisible();
  await expect(french.getByRole("button", { name: "Insérées récemment", exact: true })).toBeVisible();
  await expect(french.getByText("Opening Hours", { exact: true })).toBeVisible();
  await expect(canvas.locator("html")).toHaveAttribute("lang", "en");
  await french.getByRole("button", { name: "Supprimer Opening Hours", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer", exact: true }).click();
  await expect(french.getByText("Aucune section enregistrée.", { exact: true })).toBeVisible();
}

export async function exerciseSavedLibraryGap({ page }: { page: Page }) {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  await createProject(page, "Saved gap fixture");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const section = (anchor: string): DNode => ({ type: "group", props: { tag: "section", anchor, minHeight: "5rem" },
    children: [{ type: "paragraph", props: { text: `Content at ${anchor}` } }] });
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  design.pages![0].nodes = [section("first-gap"), section("second-gap")];
  expect((await call("SaveDesign", project, design)).saved).toBe(true);
  const original = (await call("LoadWorkspace", project)).design;
  const fixtures: string[] = [];
  const save = async (name: string, node: DNode) => {
    const item = await call("SaveToLibrary", project, name, node);
    expect(typeof item.id).toBe("string");
    fixtures.push(item.id);
  };
  try {
    await save("Gap reusable example", { ...section("chosen-saved"),
      children: [{ type: "paragraph", props: { text: "A section kept for later." } }] });
    await save("Gap ineligible slot", { type: "group", props: { tag: "section", sectionSlot: "body" } });
    await page.reload();
    const canvas = page.frameLocator("iframe.canvas");
    const add = page.getByRole("button", { name: "Add section between these sections" });
    const chooser = page.getByRole("dialog", { name: "Section library", exact: true });
    const open = async () => {
      await canvas.locator("#first-gap").click();
      await add.click();
      await expect(chooser).toBeVisible();
    };
    await open();
    await chooser.getByRole("button", { name: "Saved", exact: true }).click({ timeout: 3500 });
    const option = chooser.getByRole("button", { name: "Insert Gap reusable example", exact: true });
    await expect(option).toBeVisible();
    await expect(chooser.getByText("Gap ineligible slot")).toHaveCount(0);
    await chooser.getByRole("button", { name: "Close", exact: true }).click();
    await expect(add).toBeFocused();
    expect((await call("LoadWorkspace", project)).design).toEqual(original);
    await open();
    await chooser.getByRole("button", { name: "Saved", exact: true }).click();
    await option.click();
    await expect(canvas.locator("#first-gap + #chosen-saved + #second-gap")).toHaveCount(1);
    await expect.poll(async () => (await call("LoadWorkspace", project)).design.pages[0].nodes.length).toBe(3);
    await page.getByRole("button", { name: "Undo", exact: true }).first().click();
    await expect(canvas.locator("#first-gap + #second-gap")).toHaveCount(1);
    await expect.poll(async () => (await call("LoadWorkspace", project)).design.pages[0].nodes.length).toBe(2);
    await open();
    await chooser.getByRole("button", { name: "Recent", exact: true }).click();
    await option.click();
    await expect(canvas.locator("#first-gap + #chosen-saved + #second-gap")).toHaveCount(1);
    const saved = (await call("LoadWorkspace", project)).design;
    expect(saved.pages[0].nodes).toHaveLength(3);
    await page.reload();
    await expect(canvas.locator("#first-gap + #chosen-saved + #second-gap")).toHaveCount(1);
    await open();
    await chooser.getByRole("button", { name: "Saved", exact: true }).click();
    await expect(option).toBeVisible();
    const concurrent = (await call("LoadWorkspace", project)).design;
    concurrent.pages[0].nodes[0].children[0].props.text = "A second editor saved this.";
    expect((await call("SaveDesign", project, concurrent)).saved).toBe(true);
    await option.click();
    await expect(chooser.getByRole("alert")).toContainText("The saved page changed");
    await expect(option).toBeDisabled();
    const kept = (await call("LoadWorkspace", project)).design;
    expect(kept.pages[0].nodes).toHaveLength(3);
    expect(kept.pages[0].nodes[0].children[0].props.text).toBe("A second editor saved this.");
    expect((await call("ExportAs", project, "html")).artifacts).toHaveLength(1);
    await page.goto("/__e2e__/saved-gap-fixture/");
    await expect(page.locator("#first-gap + #chosen-saved + #second-gap")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Add section between these sections" })).toHaveCount(0);
  } finally {
    for (const id of fixtures) await call("RemoveFromLibrary", id);
  }
}

// The naming window closes before the section is stored, so the library can
// be opened while that is still going on.
export async function exerciseLibraryDuringSave({ page }: { page: Page }) {
  await page.setViewportSize({ width: 1700, height: 960 });
  await page.goto("/");
  await createProject(page, "Library during a save");
  await page.route("**/call/1527532247", async (route) => {
    await new Promise((done) => setTimeout(done, 2000));
    await route.continue();
  });
  await page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do", exact: true }).click();
  await page.getByRole("tab", { name: "Format", exact: true }).click();
  await clickRibbonCommand(page, "library-save", "Clipboard");
  const prompt = page.getByRole("dialog", { name: "Name this section" });
  await prompt.getByRole("textbox").fill("Slowly stored section");
  const saving = page.waitForRequest("**/call/1527532247");
  await prompt.getByRole("button", { name: "Save to library", exact: true }).click();
  await saving;
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "library", "Site parts");
  const dialog = page.getByRole("dialog", { name: "Library", exact: true });
  await expect(dialog.getByText("Slowly stored section", { exact: true })).toBeVisible();
  // Every test shares one library.
  await dialog.getByRole("button", { name: "Delete Slowly stored section", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog.getByText("Slowly stored section", { exact: true })).toHaveCount(0);
}
