import simpleJSON from "../../../starters/designs/simple.json?raw";
import vocabularyGo from "../../../internal/domain/design/vocabulary.go?raw";
import { describe, expect, it } from "vitest";
import {
  addPage,
  getNode,
  insert,
  insertable,
  issuesAt,
  move,
  parsePath,
  previewPath,
  remove,
  removePage,
  setColor,
  setProp,
  spec,
  specs,
  updatePage,
  type Doc,
} from "./doc";

// The real starter, so these tests break if the format drifts.
const simple = (): Doc => JSON.parse(simpleJSON);

describe("paths", () => {
  it("parses and rejects", () => {
    expect(parsePath("page:home/0/2")).toEqual({ scope: "page", id: "home", indexes: [0, 2] });
    expect(parsePath("template:front-page")).toEqual({ scope: "template", id: "front-page", indexes: [] });
    expect(parsePath("menu:main/0")).toBeNull();
    expect(parsePath("page:home/x")).toBeNull();
    expect(parsePath("page:home/-1")).toBeNull();
  });
  it("finds nodes", () => {
    const d = simple();
    expect(getNode(d, "part:header/0")?.type).toBe(d.parts![0].nodes![0].type);
    expect(getNode(d, "page:home/99")).toBeUndefined();
    expect(getNode(d, "page:nope/0")).toBeUndefined();
  });
});

describe("edits are immutable", () => {
  it("setProp sets and clears", () => {
    const d = simple();
    const p = "page:about/0";
    const next = setProp(d, p, "text", "Hello");
    expect(getNode(next, p)?.props?.text).toBe("Hello");
    expect(getNode(d, p)?.props?.text).not.toBe("Hello");
    expect(getNode(setProp(next, p, "align", ""), p)?.props).not.toHaveProperty("align");
  });

  it("insert, move, remove", () => {
    const d = simple();
    const before = d.pages!.find((p) => p.id === "about")!.nodes!.length;
    const r = insert(d, "page:about", spec("heading")!.make(d), 0)!;
    expect(r.path).toBe("page:about/0");
    expect(getNode(r.doc, r.path)?.type).toBe("heading");
    const m = move(r.doc, r.path, 1);
    expect(m.path).toBe("page:about/1");
    expect(getNode(m.doc, m.path)?.type).toBe("heading");
    expect(move(m.doc, "page:about/0", -1).path).toBe("page:about/0"); // edge: no-op
    const gone = remove(m.doc, m.path);
    expect(gone.pages!.find((p) => p.id === "about")!.nodes!.length).toBe(before);
  });

  it("refuses children in leaves and non-columns in columns", () => {
    const d = simple();
    const leaf = insert(d, "page:about", spec("paragraph")!.make(d), 0)!;
    expect(insert(leaf.doc, leaf.path, spec("heading")!.make(d))).toBeNull();
    const cols = insert(d, "page:about", spec("columns")!.make(d), 0)!;
    expect(insert(cols.doc, cols.path, spec("heading")!.make(d))).toBeNull();
    expect(insert(cols.doc, cols.path, spec("column")!.make(d))?.path).toBe(cols.path + "/2");
  });
});

describe("pages", () => {
  it("adds with unique id and slug, as draft", () => {
    const d = simple();
    const a = addPage(d, "About");
    expect(a.id).toBe("about-2");
    const page = a.doc.pages!.find((p) => p.id === a.id)!;
    expect(page.slug).toBe("about-2");
    expect(page.status).toBe("draft");
    expect(previewPath(page)).toBe("about-2/");
    expect(previewPath(d.pages!.find((p) => p.home)!)).toBe("");
  });

  it("removing a page unlinks menus and buttons; home cannot go", () => {
    const d = simple();
    const home = d.pages!.find((p) => p.home)!;
    expect(removePage(d, home.id)).toBe(d);
    const linked = insert(d, "page:home", { type: "button", props: { text: "Go", page: "about" } }, 0)!;
    const next = removePage(linked.doc, "about");
    expect(next.pages!.some((p) => p.id === "about")).toBe(false);
    const items = JSON.stringify(next.menus);
    expect(items).not.toContain('"about"');
    expect(getNode(next, "page:home/0")?.props).toEqual({ text: "Go", url: "/" });
  });

  it("updates fields", () => {
    expect(updatePage(simple(), "about", { title: "Our story" }).pages!.find((p) => p.id === "about")!.title).toBe("Our story");
  });
});

describe("vocabulary", () => {
  it("matches the Go vocabulary", () => {
    const goTypes = [...vocabularyGo.matchAll(/NodeType = "([a-z-]+)"/g)].map((m) => m[1]);
    expect(specs.map((s) => s.type).sort()).toEqual(goTypes.sort());
  });
  it("offers template-only nodes only in templates", () => {
    const d = simple();
    expect(insertable(d, "page").some((s) => s.templateOnly)).toBe(false);
    expect(insertable(d, "template").some((s) => s.type === "content")).toBe(true);
    expect(insertable(d, "page", "columns").map((s) => s.type)).toEqual(["column"]);
  });
  it("every spec makes a node of its own type", () => {
    const d = simple();
    for (const s of specs) expect(s.make(d).type).toBe(s.type);
  });
});

it("issuesAt includes descendants only", () => {
  const issues = [{ path: "page:home/0" }, { path: "page:home/0/1" }, { path: "page:home/10" }];
  expect(issuesAt(issues, "page:home/0").length).toBe(2);
});

it("setColor", () => {
  expect(setColor(simple(), "accent", "#000000").tokens.colors!.find((c) => c.slug === "accent")!.value).toBe("#000000");
});
