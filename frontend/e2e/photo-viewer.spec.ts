import { expect, test, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

const pixel = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#286"/></svg>');

async function gallery(page: Page, { group = "studiora-viewer studiora-viewer-panel studiora-viewer-sign studiora-viewer-original", dir = "ltr", lang = "en" } = {}) {
  const runtime = async (file: string) => {
    const response = await page.request.get(`/__e2e__/${file}`);
    expect(response.ok()).toBe(true);
    return response.text();
  };
  const hex = (text: string) => Buffer.from(text).toString("hex");
  const card = (label: string, title: string, about: string) => `<div class="studiora-filter-label-${hex(label)}"><img src="${pixel}" alt="${title} alt"><h3>${title}</h3><p>${about}</p></div>`;
  await page.setContent(`<html lang="${lang}" dir="${dir}"><style>img { width: 180px } * { margin: 0 }</style><section>
    <p>${[["*", "All"], ["Water", "Water"]].map(([label, text]) => `<a class="studiora-filter-show-${hex(label)}" href="#x" style="background:${label === "*" ? "black" : "white"};color:${label === "*" ? "white" : "black"}">${text}</a>`).join("")}</p>
    <p class="studiora-filter-count">4 photographs</p>
    <div class="${group} studiora-filter" style="--viewer-background:#123">${card("Water", "River", "At dawn")}${card("Land", "Hill", "At noon")}${card("Water", "Lake", "At dusk")}
      <a href="#there"><img src="${pixel}" alt="Linked"></a></div></section></html>`);
  for (const name of ["card-filter", "photo-viewer"]) {
    await page.addStyleTag({ content: await runtime(`${name}.css`) });
    await page.addScriptTag({ content: await runtime(`${name}.js`) });
  }
  return page.getByRole("dialog");
}

test("opens photos for visitors, by keyboard too", async ({ page }) => {
  const dialog = await gallery(page);
  await expect(dialog).toHaveCount(0);
  const hill = page.getByRole("button", { name: "Open photo: Hill" });
  await hill.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveAccessibleName("Photo viewer: Hill");
  await expect(dialog.getByRole("button", { name: "Close photo" })).toBeFocused();
  await expect(dialog.locator(".viewer-count")).toHaveText("2 / 3");
  await expect(dialog).toContainText("At noon");
  await expect(dialog.getByRole("link", { name: "Open full picture" })).toHaveAttribute("href", pixel);
  await expect(dialog).toHaveCSS("background-color", "rgb(17, 34, 51)");
  // The site's own rules must not push it to the top of the window.
  const box = (await dialog.boundingBox())!, height = page.viewportSize()!.height;
  expect(Math.abs(box.y + box.height / 2 - height / 2)).toBeLessThan(2);
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("heading")).toHaveText("Lake");
  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(dialog.getByRole("heading")).toHaveText("River");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(hill).toBeFocused();
  await expect(page.getByRole("link", { name: "Linked" })).toHaveAttribute("href", "#there");
});

test("the author's buttons filter the photos the viewer walks through", async ({ page }) => {
  const dialog = await gallery(page);
  await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute("aria-pressed", "true");
  const water = page.getByRole("button", { name: "Water", exact: true });
  await water.focus();
  await page.keyboard.press("Space");
  await expect(water).toHaveAttribute("aria-pressed", "true");
  await expect(water).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(page.getByText("2 photographs")).toBeVisible();
  await expect(page.getByText("At noon")).toBeHidden();
  await page.getByText("At dawn").click();
  await expect(dialog.locator(".viewer-count")).toHaveText("1 / 2");
  await dialog.getByRole("button", { name: "Previous" }).click();
  await expect(dialog.getByRole("heading")).toHaveText("Lake");
});

test("what a filter leaves keeps the group's spacing", async ({ page }) => {
  const runtime = await (await page.request.get("/__e2e__/card-filter.js")).text(), style = await (await page.request.get("/__e2e__/card-filter.css")).text();
  const hex = (text: string) => Buffer.from(text).toString("hex");
  const labels = ["A", "B", "A", "A", "B", "A"];
  await page.setContent(`<style>${style} main { display: flex; flex-wrap: wrap; justify-content: space-between; width: 90vw } main > div { width: 32%; height: 40px } main > div:nth-child(n+5) { margin-top: 20px }</style>
    <main class="studiora-filter">${labels.map((label, index) => `<div class="studiora-filter-label-${hex(label)}">${index}</div>`).join("")}</main>`);
  await page.addScriptTag({ content: runtime });
  const places = () => page.locator("main > [class*=label]:visible").evaluateAll((cards: HTMLElement[]) => cards.map(card => [Math.round(card.offsetLeft / innerWidth * 12), card.offsetTop - card.parentElement!.offsetTop]));
  const before = await places();
  await page.getByRole("button", { name: "A", exact: true }).click();
  expect(await places()).toEqual(before.slice(0, 4));
  await page.setViewportSize({ width: 700, height: 600 });
  await expect.poll(places).toEqual(before.slice(0, 4));
  await page.getByRole("button", { name: "All" }).click();
  expect(await places()).toEqual(before);
});

test("reads right to left, and a swipe goes on", async ({ page }) => {
  const dialog = await gallery(page, { dir: "rtl", lang: "ar", group: "studiora-viewer studiora-viewer-wide" });
  await page.getByRole("button", { name: "فتح الصورة: River" }).click();
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.getByRole("heading")).toHaveText("Hill");
  const swipe = (from: number, to: number) => dialog.locator(".viewer-picture").evaluate((picture, [from, to]) => {
    for (const [type, clientX] of [["pointerdown", from], ["pointerup", to]] as const) picture.dispatchEvent(new PointerEvent(type, { pointerType: "touch", clientX, clientY: 100, bubbles: true }));
  }, [from, to]);
  await swipe(100, 200);
  await expect(dialog.getByRole("heading")).toHaveText("Lake");
  await swipe(200, 100);
  await expect(dialog.getByRole("heading")).toHaveText("Hill");
});

test("sets up a gallery in the inspector", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Photo Viewer");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: [project, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const doc = (await call("LoadWorkspace")).design;
  const card = (text: string, filterLabels: string) => ({ type: "group", props: { filterLabels }, children: [{ type: "image", props: { alt: text } }, { type: "paragraph", props: { text } }] });
  doc.pages[0].nodes = [
    { type: "button", props: { text: "Water", url: "#nowhere" } },
    { type: "paragraph", props: { text: "2 photographs" } },
    { type: "group", props: { filterCards: "true" }, children: [card("River", "Water"), card("Hill", "Land")] },
  ];
  expect((await call("SaveDesign", doc)).saved).toBe(true);
  await page.reload();
  const pick = (path: string) => page.locator(`[data-outline-path="page:${doc.pages[0].id}/${path}"]`).first().click();
  const inspector = page.locator(".inspector");

  await pick("2");
  const looks = inspector.getByRole("group", { name: "When a visitor clicks a photo" });
  await expect(looks.getByRole("radio", { name: "Nothing" })).toBeChecked();
  await looks.getByRole("radio", { name: "Wide panel" }).check();
  await inspector.getByLabel("Show a small arrow on each photo").check();
  await pick("0");
  await inspector.getByLabel("Filters the elements nearby").selectOption("Water");
  await pick("1");
  await inspector.getByLabel("Show how many elements are visible").check();
  await expect.poll(async () => (await call("LoadWorkspace")).design.pages[0].nodes.map((node: { props: Record<string, string> }) => node.props)).toEqual([
    { text: "Water", filterShow: "Water" }, { text: "2 photographs", filterCount: "true" },
    { filterCards: "true", photoViewer: "wide", viewerSign: "true" },
  ]);
  await pick("2");
  await looks.getByRole("radio", { name: "Nothing" }).check();
  await expect.poll(async () => (await call("LoadWorkspace")).design.pages[0].nodes[2].props).toEqual({ filterCards: "true" });
});
