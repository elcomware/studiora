import { expect, it } from "vitest";
import { templateSketch } from "./TemplateGallery";

it("derives template landmarks and content width from actual nodes with shared parts", () => {
  expect(templateSketch({
    id: "article", name: "Article", sidebar: { part: "related", side: "left", width: "20%" },
    nodes: [
      { type: "part", props: { ref: "mast" } },
      { type: "group", props: { tag: "main", layout: "constrained", maxWidth: "40rem" }, children: [
        { type: "page-title" }, { type: "content" },
      ] },
      { type: "part", props: { ref: "bottom" } },
    ],
  }, [
    { id: "mast", name: "Mast", area: "header", nodes: null },
    { id: "bottom", name: "Site note", area: "footer", nodes: null },
  ])).toEqual({
    regions: ["header", "main", "footer"], hasTitle: true, width: "40rem",
    sidebar: { side: "left", width: "20%" },
  });
});

it("does not draw a header or a page title the template does not contain", () => {
  expect(templateSketch({ id: "wide", name: "Wide", nodes: [
    { type: "group", props: { tag: "main", layout: "stack" }, children: [{ type: "content" }] },
  ] })).toEqual({ regions: ["main"], hasTitle: false, width: "wide", sidebar: undefined });
});
