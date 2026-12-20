import simple from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import type { Doc } from "./doc";
import * as kits from "./pageSectionKits";

const start = () => JSON.parse(simple) as Doc;

describe("curated page section kits", () => {
  it("offers eight distinct purpose-led sets of editable sections", () => {
    expect(Object.keys(kits.pageSectionKits)).toEqual(["home", "about", "services", "contact", "landing", "article", "event", "publication"]);
    const combinations = Object.values(kits.pageSectionKits);
    expect(new Set(combinations.map(kit => kit.map(([category]) => category).join("/"))).size).toBe(combinations.length);
    for (const recipe of combinations) {
      expect(recipe.length).toBeGreaterThanOrEqual(3);
      expect(new Set(recipe.map(([category]) => category)).size).toBe(recipe.length);
    }
  });

  it("adds only checked sections in recipe order without changing authored content or metadata", () => {
    const doc = start(), page = doc.pages![0], other = doc.pages![1];
    const input = JSON.stringify(doc);
    const result = kits.planPageSectionKit(doc, page.id, "home", ["cta", "hero"])!;
    expect(result.pages![0].nodes!.slice(0, page.nodes!.length)).toEqual(page.nodes);
    expect(result.pages![0].nodes!.slice(page.nodes!.length).map(node => node.props?.sectionCategory)).toEqual(["hero", "cta"]);
    expect(result.pages![1]).toBe(other);
    expect(result.site).toBe(doc.site);
    expect(result.tokens).toBe(doc.tokens);
    expect(result.parts).toBe(doc.parts);
    expect(result.pages![0]).toMatchObject({ id: page.id, status: page.status, title: page.title, slug: page.slug });
    expect(JSON.stringify(doc)).toBe(input);
    expect(JSON.stringify(result)).toContain('"sectionSample":"true"');
  });

  it("uses the target page language and refuses malformed selection without an edit", () => {
    const doc = start();
    const page = doc.pages![0];
    page.language = "fr";
    const proposed = kits.planPageSectionKit(doc, page.id, "contact", ["contact"])!;
    expect(JSON.stringify(proposed.pages![0].nodes!.slice(-1)[0])).toContain("Prenez contact");
    for (const selection of [[], ["garbage"], ["contact", "contact"], ["contact", "hero", "gallery"]]) {
      expect(kits.planPageSectionKit(doc, page.id, "contact", selection)).toBeNull();
    }
    expect(kits.planPageSectionKit(doc, "missing", "contact", ["contact"])).toBeNull();
    expect(kits.planPageSectionKit(doc, page.id, "constructor", ["contact"])).toBeNull();
  });

  it("does not overwrite a changed page and ignores a save revision receipt", () => {
    const doc = start(), page = doc.pages![0];
    const saved = { ...doc, revision: doc.revision + 1 };
    expect(kits.applyPageSectionKit(saved, page, "contact", ["contact"])?.revision).toBe(saved.revision);
    const changed = { ...doc, pages: [{ ...page, title: "Edited meanwhile" }, ...doc.pages!.slice(1)] };
    expect(kits.applyPageSectionKit(changed, page, "contact", ["contact"])).toBeNull();
  });
});

it.each(["services", "event"])("adds Steps from the %s kit with a connected native list, without changing the target page", kit => {
  const doc = start(), page = doc.pages![0];
  const result = kits.planPageSectionKit(doc, page.id, kit, ["steps"])!;
  const nodes = result.pages![0].nodes!;
  const added = nodes[nodes.length - 1];
  expect(added).toMatchObject({ props: { sectionCategory: "steps" } });
  const body = added.children?.find(child => child.props?.sectionSlot === "body")?.children?.[0];
  expect(body).toMatchObject({ type: "list", props: { ordered: "true", listSteps: "circle" } });
  expect(body?.children).toHaveLength(3);
  expect(nodes.slice(0, -1)).toEqual(page.nodes);
});


describe("Publication kit", () => {
  it("adds editable overview and publication facts before an opt-in managed download", () => {
    const doc = start(), page = doc.pages![0], before = JSON.stringify(doc);
    const result = kits.planPageSectionKit(doc, page.id, "publication", [
      "publication-downloads", "publication-details", "publication-overview",
    ])!;
    expect(result).not.toBeNull();
    expect(JSON.stringify(doc)).toBe(before);
    const added = result.pages![0].nodes!.slice(page.nodes!.length);
    expect(added.map(piece => piece.children?.[0]?.props?.text)).toEqual([
      "Publication overview", "Publication details", "Downloads",
    ]);
    expect(added[1].children?.[1]).toMatchObject({
      type: "list",
      children: [
        { type: "list-item", props: { text: "Author or organisation: Add a name", sectionSample: "true" } },
        { type: "list-item", props: { text: "Publication date: Add the date", sectionSample: "true" } },
        { type: "list-item", props: { text: "Topic: Add a category", sectionSample: "true" } },
      ],
    });
    expect(added[2].children?.[1]).toEqual({ type: "download-list" });
    expect(result.pages![0]).toMatchObject({ id: page.id, status: page.status, title: page.title, slug: page.slug });
    expect(result.pages![1]).toBe(doc.pages![1]);
  });

  it("uses the page language, never seeds a file or a fake download link, and permits a selective append", () => {
    const doc = start(), page = doc.pages![0];
    page.language = "fr-CA";
    const result = kits.planPageSectionKit(doc, page.id, "publication", ["publication-downloads"])!;
    const added = result.pages![0].nodes!.slice(page.nodes!.length);
    expect(added).toHaveLength(1);
    expect(added[0].children).toEqual([
      { type: "heading", props: { level: "2", text: "Téléchargements" } },
      { type: "download-list" },
    ]);
    expect(kits.planPageSectionKit(doc, page.id, "event", ["publication-downloads"])).toBeNull();
  });
});
