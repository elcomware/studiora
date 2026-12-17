import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { useText } from "../i18n/InterfaceLanguage";
import { makeRow, type Doc } from "./doc";
import { StructureTool } from "./StructureTool";
import { describeStructureNode } from "./structureDescription";

const english: Pick<ReturnType<typeof useText>, "caption" | "text" | "number"> = {
  caption: (label) => label,
  text: (key, values) => values ? `${key}:${Object.values(values).join(",")}` : key,
  number: new Intl.NumberFormat("en"),
};

describe("Structure tool", () => {
  it("describes nested groups, known and custom rows, and individual column widths", () => {
    expect(describeStructureNode({ type: "group", children: [makeRow("2")] }, english)).toBe("inspector.kindStack · studio.structureElementOne");
    expect(describeStructureNode({ type: "group", props: { tag: "header", layout: "row" } }, english))
      .toBe("<header> · inspector.kindRow · studio.structureElementCount:0");
    expect(describeStructureNode(makeRow("2"), english)).toBe("Two equal cells");
    expect(describeStructureNode(makeRow("33-67"), english)).toBe("Narrow and wide · studio.structureCellCount:2");
    expect(describeStructureNode({ type: "columns", children: [{ type: "column", props: { width: "15%" } }] }, english))
      .toBe("studio.structureCustomLayout · studio.structureCellOne");
    expect(describeStructureNode({ type: "column", props: { width: "15%" } }, english)).toBe("studio.structureWidth:15%");
    expect(describeStructureNode({ type: "paragraph" }, english)).toBe("");
  });

  it("renders separate scopes with unique paths even when they share the same name and ID", () => {
    const doc = {
      templates: [{ id: "shared", name: "Shared", nodes: [{ type: "heading" }] }],
      parts: [{ id: "shared", name: "Shared", nodes: [{ type: "image" }] }],
    } as Doc;
    const render = (selected: string) => renderToStaticMarkup(createElement(StructureTool, {
      doc, selected, onSelect: () => {}, onAdd: () => {},
    }));
    const template = render("template:shared/0");
    expect(template).toContain("Templates");
    expect(template).toContain("Parts");
    expect(template).toContain('data-outline-path="template:shared/0"');
    expect(template).not.toContain('data-outline-path="part:shared/0"');
    expect(render("page:home/0")).toContain('data-outline-path="template:shared/0"');
    const part = render("part:shared/0");
    expect(part).toContain('data-outline-path="part:shared/0"');
    expect(part).not.toContain('data-outline-path="template:shared/0"');
  });
});
