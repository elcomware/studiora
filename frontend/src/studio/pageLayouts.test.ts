import { describe, expect, it } from "vitest";
import simple from "../../../starters/designs/simple.json?raw";
import { findFirst, templateFor, type DNode, type Doc } from "./doc";
import { applyPageLayout, pageLayoutChoices, type LayoutCopyLabels } from "./pageLayouts";

const labels: LayoutCopyLabels = {
  landing: { name: "Landing canvas", description: "Hero first" },
  editorial: { name: "Editorial page", description: "A readable article" },
  sidebar: { name: "Page with sidebar", description: "Body and a rail" },
  sidebarPart: "Page sidebar",
  related: "Related information",
};
const fixture = (): Doc => JSON.parse(simple);

describe("optional page layouts", () => {
  it("offers three starting points using the current header and footer, without changing the design", () => {
    const d = fixture();
    const before = JSON.stringify(d);
    const choices = pageLayoutChoices(d, "home", labels);
    expect(choices.filter((choice) => choice.suggested).map((choice) => choice.name))
      .toEqual(["Landing canvas", "Editorial page", "Page with sidebar"]);
    expect(choices.find((choice) => choice.current)?.template.id).toBe(templateFor(d, d.pages![0])!.id);
    for (const { template, suggested } of choices) {
      if (!suggested) continue;
      expect(template.nodes?.map((node) => node.type)).toEqual(["part", "group", "part"]);
      expect(template.nodes?.[0].props?.ref).toBe("header");
      expect(template.nodes?.[2].props?.ref).toBe("footer");
      const walk = (nodes?: DNode[] | null): string[] =>
        (nodes ?? []).flatMap((node) => [node.type, ...walk(node.children)]);
      expect(walk(template.nodes).filter((type) => type === "content")).toHaveLength(1);
    }
    expect(JSON.stringify(d)).toBe(before);
  });

  it("copies a choice for only the chosen page without changing content or styles", () => {
    const d = fixture();
    const before = JSON.stringify(d);
    const next = applyPageLayout(d, "home", "suggested:sidebar", labels)!;
    const page = next.doc.pages![0];
    expect(page.template).toBe(next.id);
    expect(page.nodes).toEqual(d.pages![0].nodes);
    expect(next.doc.pages!.slice(1)).toEqual(d.pages!.slice(1));
    expect(next.doc.tokens).toEqual(d.tokens);
    expect(next.doc.parts!.slice(0, d.parts!.length)).toEqual(d.parts);
    const side = templateFor(next.doc, page)!.sidebar;
    expect(next.doc.parts?.find((part) => part.id === side?.part)?.area).toBe("sidebar");
    expect(findFirst(next.doc, `template:${next.id}`, "content")).not.toBe("");
    expect(applyPageLayout(next.doc, "missing", "suggested:sidebar", labels)).toBeNull();
    expect(JSON.stringify(d)).toBe(before);
  });

  it("can use an existing layout as a separate editable copy, with a unique ID", () => {
    const d = fixture();
    const about = d.pages!.find((page) => !page.home)!;
    const origin = templateFor(d, d.pages![0])!;
    const next = applyPageLayout(d, about.id, `existing:${origin.id}`, labels)!;
    expect(next.id).not.toBe(origin.id);
    expect(templateFor(next.doc, next.doc.pages!.find((p) => p.id === about.id))?.nodes).toEqual(origin.nodes);
    expect(templateFor(next.doc, next.doc.pages![0])).toEqual(origin);
    expect(applyPageLayout(next.doc, about.id, `existing:${next.id}`, labels)?.id).not.toBe(next.id);
  });
});
