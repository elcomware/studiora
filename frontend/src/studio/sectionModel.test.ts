import simple from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { getNode, setProp, type Doc } from "./doc";
import { makeSection, sectionPreview } from "./sectionCatalog";
import { applySectionFrame, insertSection, sectionCategories, sectionFrames, sectionSelection } from "./sectionModel";

describe("section presets use the site's editable content tree", () => {
  it("preserves every role, authored link, image and independent block when a frame changes", () => {
    const start = JSON.parse(simple) as Doc;
    const id = start.pages![0].id;
    const preset = makeSection(start, id, "cta", "stack");
    preset.children!.push({ type: "image", props: { src: "assets/local.webp", caption: "The original caption" } });
    const inserted = insertSection(start, id, preset)!;
    const picked = sectionSelection(inserted.doc, inserted.path + "/0/0")!;
    const accepted = { ...inserted.doc, revision: inserted.doc.revision + 1 };
    const moved = applySectionFrame(accepted, picked.anchor, picked.node, "band")!;
    expect(getNode(moved, inserted.path)?.children).toBe(picked.node.children);
    expect(getNode(moved, inserted.path)?.props?.sectionFrame).toBe("band");
    const changed = setProp(accepted, picked.anchor, "sectionFrame", "left");
    expect(applySectionFrame(changed, picked.anchor, picked.node, "band")).toBeNull();
  });

  it("keeps original styling and section copy separate from the actual project", () => {
    const start = JSON.parse(simple) as Doc;
    start.site = { ...start.site, language: "fr" };
    const id = start.pages![0].id;
    const preset = makeSection(start, id, "faq", "center");
    expect(preset.children?.[0]?.children?.[0]?.props?.text).toBe("Questions fréquentes");
    expect(sectionPreview(start, id, preset, false)?.tokens).toBe(start.tokens);
    expect(sectionPreview(start, id, preset, true)?.tokens.base.font).not.toBe(start.tokens.base.font);
    expect(start.pages?.[0]?.nodes?.includes(preset)).toBe(false);
    const inserted = insertSection(start, id, preset)!;
    const heading = inserted.path + "/0/0";
    expect(getNode(inserted.doc, heading)?.props?.sectionSample).toBe("true");
    expect(getNode(setProp(inserted.doc, heading, "text", "Notre aide"), heading)?.props?.sectionSample).toBeUndefined();
  });

  it("uses the configured logo for a footer preview rather than inventing branding", () => {
    const start = JSON.parse(simple) as Doc;
    const id = start.pages![0].id;
    const logo = { type: "site-logo", props: { src: "assets/site-logo.svg", alt: "Our studio" } };
    start.parts![0].nodes!.unshift(logo);
    const footer = makeSection(start, id, "footer", "band");
    expect(footer.children?.[0]?.children?.[0]).toBe(logo);
    expect(sectionPreview(start, id, footer, true)?.pages?.find(p => p.id === id)?.nodes?.[0]).toBe(footer);
  });

  it("defines eight separate frame identifiers for every category", () => {
    const start = JSON.parse(simple) as Doc;
    const id = start.pages![0].id;
    expect(sectionCategories).toHaveLength(16);
    expect(new Set(sectionFrames).size).toBe(8);
    for (const category of sectionCategories) {
      expect(new Set(sectionFrames.map(frame => makeSection(start, id, category, frame).props?.sectionFrame)).size).toBe(8);
    }
  });
});
