import simpleJSON from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { getNode, setProp, type Doc } from "./doc";
import { imageTextSelection, imageTextShare, insertImageText } from "./imageTextModel";

describe("editable image and text", () => {
  it("changes only composition properties, while both content subtrees retain identity", () => {
    const base = JSON.parse(simpleJSON) as Doc;
    const result = insertImageText(base, base.pages![0], "")!;
    const current = getNode(result.doc, result.path)!;
    const next = setProp(setProp(result.doc, result.path, "imageTextLayout", "wrap"), result.path, "imageTextShare", "59");
    const composed = getNode(next, result.path)!;
    expect(composed.children).toBe(current.children);
    expect(current.props?.imageTextLayout).toBe("left");
    expect(imageTextSelection(next, result.path + "/1/0")).toEqual({ path: result.path, mode: "wrap", share: 59 });
    expect(imageTextShare("105")).toBe(50);
  });

  it("inserts an independent, localized section after the selected page block", () => {
    const base = JSON.parse(simpleJSON) as Doc;
    const home = base.pages![0];
    const first = insertImageText(base, { ...home, language: "fr-FR" }, `page:${home.id}/0`)!;
    const stored = getNode(first.doc, first.path)!;
    expect(stored.children?.[1]?.children?.[0]?.props?.text).toBe("Votre titre ici");
    const second = insertImageText(first.doc, home, first.path + "/1/0")!;
    expect(second.path.split("/").length).toBe(first.path.split("/").length);
    expect(getNode(second.doc, first.path)).toEqual(stored);
  });
});
