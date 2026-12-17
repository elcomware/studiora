import { describe, expect, it } from "vitest";
import { getNode, setProp, type DNode, type Doc, type Page, type Part, type Template } from "./doc";
import { applyListTypeChange } from "./listTypeEdit";
import type { ListTypeRange } from "./listTypePlan";

const item = (text: string, children?: DNode[]): DNode => ({ type: "list-item", props: { text }, children });
const list = (children: DNode[], props: DNode["props"] = {}): DNode => ({ type: "list", props, children });
const para = (text: string): DNode => ({ type: "paragraph", props: { text } });
const page = (id: string, ...nodes: DNode[]): Page => ({ id, slug: id, title: id, status: "draft", nodes });
const document = (p: Page[], parts: Part[] = [], templates: Template[] = []): Doc =>
  ({ pages: p, parts, templates } as unknown as Doc);
const middle: ListTypeRange = { first: 1, last: 1, picked: 1, kind: "bullets" };

describe("applyListTypeChange", () => {
  it("replaces only the one root list with sections, keeps the old undo snapshot and remaps the selected item", () => {
    const intro = para("intro");
    const ending = para("end");
    const ordered = list([item("A"), item("B"), item("C")], { anchor: "source", ordered: "true" });
    const other = page("other", para("other"));
    const original = document([page("home", intro, ordered, ending), other]);
    const result = applyListTypeChange(original, "page:home/1", ordered, middle);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.path).toBe("page:home/2/0");
    expect(getNode(result.doc, result.path)).toBe(ordered.children?.[1]);
    expect(getNode(result.doc, "page:home/1")?.props?.anchor).toBe("source");
    expect(getNode(result.doc, "page:home/3")?.props?.start).toBe("3");
    expect(getNode(result.doc, "page:home/4")).toBe(ending);
    expect(getNode(result.doc, "page:home/0")).toBe(intro);
    expect(result.doc.pages?.[1]).toBe(other);
    expect(result.doc.parts).toBe(original.parts);
    expect(result.doc.templates).toBe(original.templates);
    expect(original.pages?.[0].nodes).toEqual([intro, ordered, ending]);
  });
  it("splits exactly the chosen nested list and leaves its owning item and neighboring nested list intact", () => {
    const inner = list([item("A"), item("B"), item("C")], { ordered: "true", start: "24", reversed: "true" });
    const before = list([item("Earlier list")]);
    const nested = item("Parent item", [before, inner]);
    const after = item("Other root item");
    const d = document([page("home", list([nested, after]))]);
    const result = applyListTypeChange(d, "page:home/0/0/1", inner, middle);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.path).toBe("page:home/0/0/2/0");
    expect(getNode(result.doc, result.path)).toBe(inner.children?.[1]);
    expect(getNode(result.doc, "page:home/0/0")?.props).toBe(nested.props);
    expect(getNode(result.doc, "page:home/0/0/0")).toBe(before);
    expect(getNode(result.doc, "page:home/0/0/3")?.props?.start).toBe("22");
    expect(getNode(result.doc, "page:home/0/1")).toBe(after);
    expect(getNode(d, "page:home/0/0/1")).toBe(inner);
    expect(getNode(d, "page:home/0/0")?.children).toHaveLength(2);
  });
  it("supports separate part and template roots without touching unused owner collections", () => {
    const listA = list([item("first"), item("second"), item("third")], { ordered: "true" });
    const listB = list([item("one"), item("two"), item("three")], { ordered: "true" });
    const d = document([page("home")], [{id:"footer", name:"Footer", area:"footer", nodes:[listA]}], [{id:"default", name:"Default", nodes:[listB]}]);
    const a = applyListTypeChange(d, "part:footer/0", listA, middle);
    const b = applyListTypeChange(d, "template:default/0", listB, middle);
    expect(a.ok).toBe(true); expect(b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(a.path).toBe("part:footer/1/0");
    expect(b.path).toBe("template:default/1/0");
    expect(getNode(a.doc, a.path)).toBe(listA.children?.[1]);
    expect(getNode(b.doc, b.path)).toBe(listB.children?.[1]);
    expect(a.doc.templates).toBe(d.templates);
    expect(b.doc.parts).toBe(d.parts);
    expect(a.doc.pages).toBe(d.pages);
    expect(b.doc.pages).toBe(d.pages);
  });
  it("rejects stale snapshots, missing and noncanonical paths, without writing", () => {
    const items = [item("A"), item("B"), item("C")];
    const ordered = list(items, { ordered: "true" });
    const other = list(items, { ordered: "true" });
    const d = document([page("home", ordered)]);
    expect(applyListTypeChange(d, "page:home/0", other, middle)).toEqual({ok:false,reason:"stale"});
    for (const malformed of ["page:home", "page:home/00", "page:home/0/", "page:home/-1", "page:home//"]) {
      expect(applyListTypeChange(d, malformed, ordered, middle)).toEqual({ok:false,reason:"stale"});
    }
    expect(applyListTypeChange(d, "page:missing/0", ordered, middle)).toEqual({ok:false,reason:"stale"});
    expect(getNode(d, "page:home/0")).toBe(ordered);
  });
  it("preserves an intervening edit to a different sibling and refuses a newly written selected item", () => {
    const ordered = list([item("A"), item("B"), item("C")], { ordered: "true" });
    const d = document([page("home", para("before"), ordered)]);
    const independent = setProp(d, "page:home/0", "text", "changed elsewhere");
    const result = applyListTypeChange(independent, "page:home/1", ordered, middle);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(getNode(result.doc, "page:home/0")?.props?.text).toBe("changed elsewhere");
    const written = setProp(d, "page:home/1/1", "text", "new draft");
    expect(applyListTypeChange(written, "page:home/1", ordered, middle)).toEqual({ok:false,reason:"stale"});
    expect(getNode(written, "page:home/1/1")?.props?.text).toBe("new draft");
  });
});
