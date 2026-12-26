import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url));

/** Answers as if the add-on that opens the advanced tools were in use. */
export async function withTools(page: Page) {
  await page.route("**/call/4158329829", (route) => route.fulfill({ json: { permissions: ["tools"], panels: [] } }));
}

/** Answers as if the add-on with the finished designs were in use, as in every
 * plan that holds the tools too. */
export async function withDesigns(page: Page) {
  await page.route("**/call/4158329829", (route) => route.fulfill({ json: { permissions: ["tools"],
    panels: [{ id: "sections", name: { en: "Ready-made Sections", fr: "Sections prêtes" }, version: "1.0.0", place: "sections", styled: false }] } }));
  await page.route("**/add-on/sections/1.0.0/ui.js", (route) => route.fulfill({ contentType: "text/javascript", body: read("designs-pack.js") }));
  await page.route("**/add-on/sections/1.0.0/test-clip.webm", (route) => route.fulfill({ contentType: "video/webm", body: read("clip.webm") }));
}
