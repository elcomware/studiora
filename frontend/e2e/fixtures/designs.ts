import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url));

/** Answers as if the add-on with the finished designs were in use. */
export async function withDesigns(page: Page) {
  await page.route("**/call/4158329829", (route) => route.fulfill({ json: { permissions: [],
    panels: [{ id: "sections", name: { en: "Ready-made Sections", fr: "Sections prêtes" }, version: "1.0.0", place: "sections", styled: false }] } }));
  await page.route("**/add-on/sections/1.0.0/ui.js", (route) => route.fulfill({ contentType: "text/javascript", body: read("designs-pack.js") }));
  await page.route("**/add-on/sections/1.0.0/test-clip.webm", (route) => route.fulfill({ contentType: "video/webm", body: read("clip.webm") }));
}
