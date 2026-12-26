import simple from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import testDesigns from "../../e2e/fixtures/designs-pack.js";
import { designHost, isPaidSection } from "./designPack";
import { getNode, setProp, type DNode, type Doc } from "./doc";
import { readGallery, writeGallery } from "./galleryModel";
import { changeHeroCompositionKeepingAuthoredBody, changeUnmodifiedHeroComposition, heroCompositionState, makeSection as build, sectionPreview } from "./sectionCatalog";
import { applySectionFrame, insertSection, sectionCategories, sectionFrames, sectionSelection } from "./sectionModel";

const { sections } = testDesigns(designHost);
type Build = typeof build extends (...args: [...infer A, designs?: typeof sections]) => DNode ? A : never;
const makeSection = (...[doc, pageId, category, frame, faq, hero, extras, pricing, gallery]: Build) =>
  build(doc, pageId, category, frame, faq, hero, extras, pricing, gallery, sections);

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

  it.each(sectionCategories.filter(category => category !== "hero"))(
    "retains all authored slots and custom content when the %s frame changes",
    category => {
      const doc = JSON.parse(simple) as Doc;
      const id = doc.pages![0].id;
      const preset = makeSection(doc, id, category, "stack");
      const authored: DNode[] = [
        { type: "paragraph", props: { text: "Preserve this entire draft" } },
        { type: "image", props: { src: "assets/authored.webp", caption: "Original caption" } },
        { type: "button", props: { text: "Author’s link", url: "https://example.org/reference" } },
      ];
      preset.children!.push(...authored);
      const placed = insertSection(doc, id, preset)!;
      const picked = sectionSelection(placed.doc, placed.path + "/0/0")!;
      const next = applySectionFrame(placed.doc, picked.anchor, picked.node, "editorial");
      expect(next).not.toBeNull();
      const chosen = getNode(next!, placed.path)!;
      expect(chosen.props?.sectionFrame).toBe("editorial");
      expect(chosen.children).toBe(picked.node.children);
      expect(chosen.children?.slice(-3)).toEqual(authored);
    },
  );

  it("retains the authored gallery images and custom blocks while rearranging its layout", () => {
    const doc = JSON.parse(simple) as Doc;
    const id = doc.pages![0].id;
    const first: DNode = { type: "image", props: { src: "assets/first.webp", caption: "The first visit", url: "https://example.org/first" } };
    const second: DNode = { type: "image", props: { src: "assets/second.webp", caption: "The second visit" } };
    const credit: DNode = { type: "paragraph", props: { text: "An authored photo credit" } };
    const preset = writeGallery(makeSection(doc, id, "gallery", "stack", undefined, undefined, undefined, undefined, true), {
      layout: "grid",
      photos: [{ key: "one", node: first }, { key: "two", node: second }],
    });
    const body = preset.children!.find(child => child.props?.sectionSlot === "body")!;
    body.children!.splice(1, 0, credit);
    const placed = insertSection(doc, id, preset)!;
    const picked = sectionSelection(placed.doc, placed.path + "/0/0")!;
    const saved = readGallery(picked.node)!;
    const result = applySectionFrame(placed.doc, picked.anchor, picked.node, "band", undefined, undefined, { ...saved, layout: "filmstrip" });
    expect(result).not.toBeNull();
    const next = getNode(result!, placed.path)!;
    expect(next.props).toMatchObject({ sectionFrame: "band", galleryLayout: "filmstrip" });
    expect(next.children?.find(child => child.props?.sectionSlot === "body")?.children).toEqual([first, credit, second]);
    expect(next.children?.find(child => child.props?.sectionSlot === "lead")).toBe(picked.node.children?.[0]);
    expect(getNode(placed.doc, placed.path)?.props?.galleryLayout).toBe("grid");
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

  it("switches a stock Hero body without rewriting the authored lead, action or extras", () => {
    const doc = JSON.parse(simple) as Doc;
    const id = doc.pages![0].id;
    const node = makeSection(doc, id, "hero", "left", "multiple", "form");
    const [lead, body, action] = node.children!;
    lead.children![0].props!.text = "A unique authored heading";
    action.children![0].props!.url = "https://example.org/visit";
    const extra = { type: "image", props: { src: "assets/unchanged.webp", caption: "Keep the authored image" } };
    node.children!.push(extra);
    expect(heroCompositionState(doc, id, node)).toEqual({ composition: "form", replaceable: true, canKeepBody: false });
    const changed = changeUnmodifiedHeroComposition(doc, id, node, "text")!;
    expect(changed.children).toEqual([lead, action, extra]);
    expect(changed.children?.[0]).toBe(lead);
    expect(changed.children?.[1]).toBe(action);
    expect(changed.children?.[2]).toBe(extra);
    expect(node.children?.[1]).toBe(body);
    const restoredShape = changeUnmodifiedHeroComposition(doc, id, changed, "slider")!;
    expect(restoredShape.children?.[1]?.children?.[0]?.type).toBe("slideshow");
    expect(restoredShape.children?.[2]).toBe(action);
  });

  it("never replaces authored Hero body content or an ambiguous body", () => {
    const doc = JSON.parse(simple) as Doc;
    const id = doc.pages![0].id;
    const authored = makeSection(doc, id, "hero", "panel", "multiple", "form");
    authored.children![1].children![0].props!.submitLabel = "Register as a mentor";
    expect(heroCompositionState(doc, id, authored)).toEqual({ composition: "form", replaceable: false, canKeepBody: true });
    expect(changeUnmodifiedHeroComposition(doc, id, authored, "text")).toBeNull();
    const duplicate = makeSection(doc, id, "hero", "panel", "multiple", "form");
    duplicate.children!.push(duplicate.children![1]);
    expect(changeUnmodifiedHeroComposition(doc, id, duplicate, "slider")).toBeNull();
  });


  it("retains a customized Hero body as one ordinary row and never accumulates copies", () => {
    const doc = JSON.parse(simple) as Doc;
    const id = doc.pages![0].id;
    const node = makeSection(doc, id, "hero", "right", "multiple", "form", { secondaryPage: "contact" });
    const [lead, body, actions] = node.children!;
    body.props = { ...body.props, anchor: "keep-contact", background: "#204066" };
    const form = body.children![0];
    form.props!.submitLabel = "Send my own registration";
    const photo: DNode = { type: "image", props: { src: "assets/real-supplied.webp", caption: "Our people" } };
    body.children!.push(photo);
    const extra: DNode = { type: "paragraph", props: { text: "Independent addition" } };
    node.children!.push(extra);
    expect(actions.children?.map(n => n.props?.page)).toEqual(["about", "contact"]);
    const state = heroCompositionState(doc, id, node);
    expect(state.canKeepBody).toBe(true);
    expect(changeHeroCompositionKeepingAuthoredBody(doc, id, node, state.composition)).toBe(node);
    const next = changeHeroCompositionKeepingAuthoredBody(doc, id, node, "text")!;
    const [newLead, newActions, newExtra, retained] = next.children!;
    expect(newLead).toBe(lead);
    expect(newActions).toBe(actions);
    expect(newExtra).toBe(extra);
    expect(retained.props).toEqual({ anchor: "keep-contact", background: "#204066" });
    expect(retained.children).toBe(body.children);
    expect(retained.children?.[0]).toBe(form);
    expect(retained.children?.[1]).toBe(photo);
    expect(body.props.sectionSlot).toBe("body");
    const again = changeHeroCompositionKeepingAuthoredBody(doc, id, next, "slider")!;
    expect(again.children?.[1]?.children?.[0]?.type).toBe("slideshow");
    expect(again.children?.filter(n => n.props?.anchor === "keep-contact")).toEqual([retained]);
    expect(again.children?.[again.children.length - 1]).toBe(retained);

    const added = insertSection(doc, id, node)!;
    const stale = setProp(added.doc, added.path + "/1/0", "submitLabel", "Another newer registration");
    expect(applySectionFrame(stale, added.path, node, "band", undefined, undefined, undefined,
      (latest, current) => changeHeroCompositionKeepingAuthoredBody(latest, id, current, "text"))).toBeNull();
    expect(changeHeroCompositionKeepingAuthoredBody(doc, id, { ...node, children: [...node.children!, body] }, "text")).toBeNull();
    expect(changeHeroCompositionKeepingAuthoredBody(doc, id, { ...node, children: [lead, { ...body, type: "heading" }, actions] }, "text")).toBeNull();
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

describe("the finished sections of the add-on", () => {
  it("are the only ones that need it", () => {
    const doc = JSON.parse(simple) as Doc;
    const id = doc.pages![0].id;
    const free = sectionCategories.filter((category) => !isPaidSection(category));
    expect(free).toEqual(["hero", "image-text", "cards", "faq", "contact", "cta"]);
    for (const category of sectionCategories) {
      const alone = () => build(doc, id, category, "stack");
      if (isPaidSection(category)) expect(alone, category).toThrow(category);
      else expect(alone()).toEqual(makeSection(doc, id, category, "stack"));
    }
  });
});

describe("testimonial sample review", () => {
  it.each(["en", "fr"])("keeps the whole attributed prefab quote in review after editing its body in %s", language => {
    const start = JSON.parse(simple) as Doc;
    const page = start.pages![0];
    page.language = language;
    const preset = makeSection(start, page.id, "testimonials", "stack");
    const inserted = insertSection(start, page.id, preset)!;
    const path = inserted.path + "/1/0";
    const sample = getNode(inserted.doc, path)!;
    expect(sample.type).toBe("quote");
    expect(sample.props?.sectionSample).toBe("true");
    expect(sample.props?.cite).toBeTruthy();

    const edited = setProp(inserted.doc, path, "text", "A verified quotation");
    expect(getNode(edited, path)?.props).toMatchObject({
      text: "A verified quotation", cite: sample.props?.cite, sectionSample: "true",
    });
    const attributed = setProp(edited, path, "cite", "A consenting customer");
    expect(getNode(attributed, path)?.props?.sectionSample).toBe("true");
    const approved = setProp(attributed, path, "sectionSample", "");
    const authored = setProp(approved, path, "text", "A corrected quotation");
    expect(getNode(authored, path)?.props).toMatchObject({
      text: "A corrected quotation", cite: "A consenting customer",
    });
    expect(getNode(authored, path)?.props?.sectionSample).toBeUndefined();
    expect(getNode(inserted.doc, path)).toBe(sample);

    const noCitation = setProp(inserted.doc, path, "cite", "");
    expect(getNode(noCitation, path)?.props?.sectionSample).toBe("true");
    const bodyReplaced = setProp(noCitation, path, "text", "An unattributed quotation");
    expect(getNode(bodyReplaced, path)?.props?.sectionSample).toBeUndefined();
  });
});

describe("ready-made Steps", () => {
  it.each([
    ["en", ["Item one", "Item two", "Item three"]],
    ["fr", ["Point un", "Point deux", "Point trois"]],
  ] as const)("uses marked native process steps in %s without changing Features", (language, labels) => {
    const doc = JSON.parse(simple) as Doc;
    const page = doc.pages![0];
    page.language = language;
    const body = (section: DNode) => section.children?.find(child => child.props?.sectionSlot === "body")?.children?.[0];
    const steps = body(makeSection(doc, page.id, "steps", "stack"));
    expect(steps).toMatchObject({ type: "list", props: { ordered: "true", listSteps: "circle" } });
    expect(steps?.children).toEqual(labels.map(text => ({ type: "list-item", props: { text, sectionSample: "true" } })));
    expect(body(makeSection(doc, page.id, "features", "stack"))?.props).toEqual({});
  });
});
