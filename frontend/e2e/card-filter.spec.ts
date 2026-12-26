import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("labels cards and shows their filter buttons on the canvas", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Card Filter");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: [project, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const doc = (await call("LoadWorkspace")).design;
  const card = (text: string) => ({ type: "group", children: [{ type: "heading", props: { text, level: "3" } }] });
  doc.pages[0].nodes = [{ type: "group", props: { layout: "adaptive-grid", gridMinCardWidth: "240" }, children: ["Walking tour", "Choir night", "House rules"].map(card) }];
  expect((await call("SaveDesign", doc)).saved).toBe(true);
  await page.reload();

  await page.locator(`[data-outline-path="page:${doc.pages[0].id}/0"]`).first().click();
  const inspector = page.locator(".inspector");
  await inspector.getByLabel("Let visitors filter these").check();
  await inspector.getByLabel("Walking tour", { exact: true }).fill("Visits");
  await inspector.getByLabel("Choir night", { exact: true }).fill("Music");
  await inspector.getByLabel("Choir night", { exact: true }).press("Enter");
  await inspector.getByRole("button", { name: "Add label: Visits (Choir night)" }).click();
  await expect(inspector.getByLabel("Choir night", { exact: true })).toHaveValue("Music, Visits");
  await inspector.getByLabel("House rules", { exact: true }).fill("x".repeat(41));
  await expect(inspector.getByRole("alert")).toHaveText("Use at most 8 labels of 40 characters.");
  await inspector.getByLabel("House rules", { exact: true }).fill("");
  await inspector.getByLabel("First button", { exact: true }).fill("Everything");

  const bar = page.frameLocator("iframe").first().locator(".studiora-filter-buttons");
  await expect(bar.locator("span")).toHaveText(["Everything", "Visits", "Music"]);
  await expect.poll(async () => {
    const group = (await call("LoadWorkspace")).design.pages[0].nodes[0];
    return [group.props.filterCards, group.props.filterAll, ...group.children.map((child: { props?: Record<string, string> }) => child.props?.filterLabels ?? "")];
  }).toEqual(["true", "Everything", "Visits", "Music, Visits", ""]);
});

test("shows several slides at once with arrows above them", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Slides In View");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: [project, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const doc = (await call("LoadWorkspace")).design;
  const slide = (text: string) => ({ type: "slide", children: [{ type: "heading", props: { text, level: "3" } }] });
  doc.pages[0].nodes = [{ type: "slideshow", props: { arrowPlacement: "above-end", arrowAppearance: "words" }, children: ["One", "Two", "Three", "Four"].map(slide) }];
  expect((await call("SaveDesign", doc)).saved).toBe(true);
  await page.reload();
  await page.locator(`[data-outline-path="page:${doc.pages[0].id}/0"]`).first().click();
  const inspector = page.locator(".inspector");
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  const field = inspector.getByLabel("Slides at once", { exact: true });
  if (!await field.isVisible()) await inspector.getByText("Slides in view", { exact: true }).click();
  await field.selectOption("3");
  const canvas = page.frameLocator("iframe").first();
  await expect(canvas.locator(".studiora-slideshow > .slideshow-arrow")).toHaveText(["Previous", "Next"]);
  await expect.poll(async () => {
    const [row, one] = await Promise.all([canvas.locator(".slides").boundingBox(), canvas.locator(".slide").first().boundingBox()]);
    return Math.round(row!.width / one!.width);
  }).toBe(3);
});

test("filters cards for visitors, by keyboard too", async ({ page }) => {
  const runtime = async (file: string) => {
    const response = await page.request.get(`/__e2e__/${file}`);
    expect(response.ok()).toBe(true);
    return response.text();
  };
  const hex = (text: string) => Buffer.from(text).toString("hex");
  const label = (text: string) => `studiora-filter-label-${hex(text)}`;
  await page.setContent(`<html lang="fr"><main class="studiora-filter"><h2>Agenda</h2>
    <p class="${label("Été")}">Fête</p><div><a class="${label("Musique")} ${label("Été")}">Concert</a></div><p class="${label("Musique")}">Chorale</p></main>
    <section class="studiora-filter"><p class="${label("Seul")}">Un seul</p></section></html>`);
  await page.addStyleTag({ content: await runtime("card-filter.css") });
  await page.addScriptTag({ content: await runtime("card-filter.js") });
  const bar = page.getByRole("group", { name: "Filtrer" });
  await expect(bar).toHaveCount(1);
  await expect(bar.getByRole("button")).toHaveText(["Tout", "Été", "Musique"]);
  await expect(bar.getByRole("button", { name: "Tout" })).toHaveAttribute("aria-pressed", "true");
  await bar.getByRole("button", { name: "Été" }).focus();
  await page.keyboard.press("Enter");
  await expect(bar.getByRole("button", { pressed: true })).toHaveText("Été");
  await expect(page.getByText("Chorale")).toBeHidden();
  await expect(page.getByText("Concert")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  await bar.getByRole("button", { name: "Tout" }).click();
  await expect(page.getByText("Chorale")).toBeVisible();
});
