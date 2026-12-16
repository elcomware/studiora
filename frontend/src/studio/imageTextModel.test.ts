import simpleJSON from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { getNode, setProp, type DNode, type Doc } from "./doc";
import { alternateImageTextRun, imageTextRun, imageTextSelection, imageTextShare, insertImageText, makeImageText } from "./imageTextModel";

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


  it("alternates the selected run, without crossing a different sibling or replacing authored children", () => {
    const base = JSON.parse(simpleJSON) as Doc;
    const home = base.pages![0];
    const breakBlock: DNode = { type: "paragraph", props: { text: "Between two runs" } };
    const trailing = makeImageText(false);
    const nested = [makeImageText(false), makeImageText(false), makeImageText(false)];
    nested[0].props!.imageTextLayout = "right";
    nested[1].children![1].children![0].props!.text = "Authored text to retain";
    home.nodes = [{ type: "group", children: [...nested, breakBlock, trailing] }];
    const path = `page:${home.id}/0/1/1/0`;
    expect(imageTextRun(base, path)).toEqual({ count: 3, needsChange: true });
    const next = alternateImageTextRun(base, path);
    const contents = next.pages![0].nodes![0].children!;
    expect(contents.slice(0, 3).map(node => node.props!.imageTextLayout)).toEqual(["right", "left", "right"]);
    expect(contents[3]).toBe(breakBlock);
    expect(contents[4]).toBe(trailing);
    expect(contents[1].children).toBe(nested[1].children);
    expect(base.pages![0].nodes![0].children![2]).toBe(nested[2]);
    expect(alternateImageTextRun(next, path)).toBe(next);
    expect(imageTextRun(base, `page:${home.id}/0/4`)).toBeUndefined();
  });

  it("leaves incomplete and non-horizontal arrangements as boundaries", () => {
    const base = JSON.parse(simpleJSON) as Doc;
    const home = base.pages![0];
    const broken = makeImageText(false);
    broken.children!.pop();
    const behind = makeImageText(false);
    behind.props!.imageTextLayout = "behind";
    home.nodes = [makeImageText(false), broken, makeImageText(false), behind, makeImageText(false)];
    for (const idx of [0, 1, 2, 3, 4]) {
      const path = `page:${home.id}/${idx}`;
      expect(imageTextRun(base, path)).toBeUndefined();
      expect(alternateImageTextRun(base, path)).toBe(base);
    }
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
