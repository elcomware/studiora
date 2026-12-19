import simple from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { getNode, setProp, type DNode, type Doc } from "./doc";
import { changeCtaComposition, ctaCompositionState } from "./ctaComposition";
import { planParkCtaBody } from "./editorTray";
import { makeSection } from "./sectionCatalog";
import { insertSection } from "./sectionModel";

const start = () => JSON.parse(simple) as Doc;

describe("call-to-action role preservation", () => {
  it("omits only a stock body and keeps matching roles and extras by identity", () => {
    const doc = start(), page = doc.pages![0].id;
    const source = makeSection(doc, page, "cta", "left");
    const [lead, body, action] = source.children!;
    const extra: DNode = { type: "quote", props: { text: "Author’s note" } };
    source.children!.splice(2, 0, extra);
    expect(ctaCompositionState(doc, page, source)).toEqual({ composition: "standard", authoredBody: false });
    const short = changeCtaComposition(doc, page, source, "short")!;
    expect(short.children).toEqual([lead, extra, action]);
    expect(short.children![0]).toBe(lead);
    expect(short.children![1]).toBe(extra);
    expect(short.children![2]).toBe(action);
    expect(short.props).toBe(source.props);
    expect(source.children).toEqual([lead, body, extra, action]);
    const back = changeCtaComposition(doc, page, short, "standard")!;
    expect(back.children).toEqual(source.children);
  });

  it("keeps a customized body as ordinary editable content, including unsupported media", () => {
    const doc = start(), page = doc.pages![0].id;
    const source = makeSection(doc, page, "cta", "band");
    const [lead, body, action] = source.children!;
    body.props!.anchor = "editorial-retained";
    body.children!.push({ type: "image", props: { src: "assets/authored.png" } });
    expect(ctaCompositionState(doc, page, source)).toEqual({ composition: "standard", authoredBody: true });
    const short = changeCtaComposition(doc, page, source, "short")!;
    expect(short.children?.[0]).toBe(lead);
    expect(short.children?.[1]?.children).toBe(body.children);
    expect(short.children?.[1]?.props).toEqual({ anchor: "editorial-retained" });
    expect(short.children?.[2]).toBe(action);
    const standard = changeCtaComposition(doc, page, short, "standard")!;
    expect(changeCtaComposition(doc, page, standard, "short")?.children).toEqual(short.children);
    const added = insertSection(doc, page, source)!;
    expect(planParkCtaBody(added.doc, added.path, getNode(added.doc, added.path)!, "held-media")).toBeNull();
  });

  it("parks exactly one authored body without moving matching roles or writing on an invalid/stale plan", () => {
    const doc = start(), page = doc.pages![0].id;
    const source = makeSection(doc, page, "cta", "stack");
    source.children![1].children![0].props!.text = "Keep this private";
    const added = insertSection(doc, page, source)!;
    const saved = getNode(added.doc, added.path)!;
    const [lead, body, action] = saved.children!;
    const proposed = planParkCtaBody(added.doc, added.path, saved, "held-note")!;
    expect(proposed.schema).toBe(2);
    expect(proposed.editorTray).toEqual([{ id: "held-note", pageId: page, body }]);
    expect(getNode(proposed, added.path)?.children).toEqual([lead, action]);
    expect(getNode(added.doc, added.path)?.children).toEqual([lead, body, action]);
    const stale = setProp(added.doc, added.path + "/1/0", "text", "Later revision");
    expect(planParkCtaBody(stale, added.path, saved, "held-note")).toBeNull();
    expect(planParkCtaBody({ ...added.doc, schema: 16 }, added.path, saved, "held-note")?.schema).toBe(16);
    const ambiguous = { ...source, children: [...source.children!, body] };
    expect(ctaCompositionState(doc, page, ambiguous)).toBeUndefined();
    expect(changeCtaComposition(doc, page, ambiguous, "short")).toBeNull();
  });
});
