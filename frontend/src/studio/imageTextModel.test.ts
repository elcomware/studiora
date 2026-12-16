import simpleJSON from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { duplicate, getNode, moveTo, setProp, type DNode, type Doc } from "./doc";
import { alternateImageTextRun, imageTextRun, imageTextSelection, imageTextShare, insertImageText, makeImageText, setImageTextContinuation } from "./imageTextModel";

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

it("only continues the explicitly marked direct-page tail, including after reopen", () => {
  const doc = JSON.parse(simpleJSON) as Doc;
  const home = doc.pages![0];
  const scope = `page:${home.id}`;
  const separator: DNode = { type: "paragraph", props: { text: "Separate runs" } };
  home.nodes = [makeImageText(false), makeImageText(false), separator, makeImageText(false), makeImageText(false)];
  const a = "1".repeat(32), b = "2".repeat(32);
  const first = setImageTextContinuation(doc, `${scope}/0/1/0`, a);
  expect(first.pages![0].nodes![2]).toBe(separator);
  expect(first.pages![0].nodes![0].children).toBe(home.nodes[0].children);
  const enabled = setImageTextContinuation(first, `${scope}/3`, b);
  const between = insertImageText(enabled, home, `${scope}/0`)!;
  expect(getNode(between.doc, between.path)?.props?.imageTextSequence).toBeUndefined();
  const appended = insertImageText(enabled, home, `${scope}/1/1/0`)!;
  expect(getNode(appended.doc, appended.path)?.props).toMatchObject({ imageTextLayout: "right", imageTextSequence: a });
  expect(getNode(appended.doc, `${scope}/4`)?.props?.imageTextSequence).toBe(b);
  const reopened = JSON.parse(JSON.stringify(appended.doc)) as Doc;
  const next = insertImageText(reopened, home, appended.path)!;
  expect(getNode(next.doc, next.path)?.props).toMatchObject({ imageTextLayout: "left", imageTextSequence: a });
  const stopped = setImageTextContinuation(next.doc, next.path, null);
  expect(getNode(stopped, appended.path)?.props).toMatchObject({ imageTextLayout: "right" });
  const afterStop = insertImageText(stopped, home, next.path)!;
  expect(getNode(afterStop.doc, afterStop.path)?.props?.imageTextSequence).toBeUndefined();
});

it("does not opt in nested, malformed, singleton or already marked runs", () => {
  const doc = JSON.parse(simpleJSON) as Doc;
  const home = doc.pages![0];
  const scope = `page:${home.id}`;
  const incomplete = makeImageText(false);
  incomplete.children!.pop();
  home.nodes = [makeImageText(false), incomplete, { type: "group", children: [makeImageText(false), makeImageText(false)] }];
  const token = "3".repeat(32);
  for (const path of [`${scope}/0`, `${scope}/1`, `${scope}/2/0`])
    expect(setImageTextContinuation(doc, path, token)).toBe(doc);
  home.nodes = [makeImageText(false), makeImageText(false)];
  expect(setImageTextContinuation(doc, `${scope}/0`, "bad token")).toBe(doc);
  const enabled = setImageTextContinuation(doc, `${scope}/0`, token);
  expect(setImageTextContinuation(enabled, `${scope}/1`, "4".repeat(32))).toBe(enabled);
});

it("treats invalid and separately marked neighbors as boundaries", () => {
  const doc = JSON.parse(simpleJSON) as Doc;
  const home = doc.pages![0];
  const scope = `page:${home.id}`;
  const marked = makeImageText(false);
  marked.props!.imageTextSequence = "5".repeat(32);
  const unrelated = makeImageText(false);
  unrelated.props!.imageTextSequence = "invalid";
  home.nodes = [makeImageText(false), makeImageText(false), marked, unrelated, makeImageText(false)];
  const token = "6".repeat(32);
  const enabled = setImageTextContinuation(doc, `${scope}/1`, token);
  expect(enabled.pages![0].nodes![2]).toBe(marked);
  expect(enabled.pages![0].nodes![3]).toBe(unrelated);
  expect(setImageTextContinuation(enabled, `${scope}/3`, token)).toBe(enabled);
  const rearranged = alternateImageTextRun(enabled, `${scope}/1`);
  expect(rearranged.pages![0].nodes![2]).toBe(marked);
  expect(rearranged.pages![0].nodes![3]).toBe(unrelated);
});

it("keeps copied or relocated sections independent and clears intent when leaving horizontal layout", () => {
  const doc = JSON.parse(simpleJSON) as Doc;
  const home = doc.pages![0];
  home.nodes = [makeImageText(false), makeImageText(false), { type: "paragraph", props: { text: "Break" } }];
  const scope = `page:${home.id}`;
  const token = "7".repeat(32);
  const enabled = setImageTextContinuation(doc, `${scope}/0`, token);
  const copied = duplicate(enabled, `${scope}/1`)!;
  expect(getNode(copied.doc, copied.path)?.props?.imageTextSequence).toBeUndefined();
  expect(getNode(copied.doc, `${scope}/1`)?.props?.imageTextSequence).toBe(token);
  const moved = moveTo(enabled, `${scope}/1`, `${scope}/2`, "after")!;
  expect(getNode(moved.doc, moved.path)?.props?.imageTextSequence).toBeUndefined();
  const changed = setProp(enabled, `${scope}/1`, "imageTextLayout", "behind");
  expect(getNode(changed, `${scope}/1`)?.props?.imageTextSequence).toBeUndefined();
  expect(getNode(changed, `${scope}/0`)?.props?.imageTextSequence).toBe(token);
});
