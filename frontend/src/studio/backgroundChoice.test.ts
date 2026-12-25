import { describe, expect, it } from "vitest";
import { backgroundMode, chooseBackground, setBackground, setBackgroundSlide } from "./backgroundChoice";
import { getNode, type Doc, type Props } from "./doc";

const at = "page:home/0";
const doc = (props: Props): Doc => ({
  schema: 1, revision: 1, meta: { name: "North", author: "", version: "", description: "" },
  tokens: {
    colors: [["paper", "#ffffff"], ["ink", "#101820"], ["clay", "#a04830"], ["pine", "#1f4538"]].map(([slug, value]) => ({ slug, name: slug, value })),
    fonts: null, fontSizes: null, contentWidth: "", wideWidth: "", base: { text: "ink", background: "paper", font: "", lineHeight: "" },
  },
  parts: null, templates: null, menus: null,
  pages: [{ id: "home", slug: "", title: "Home", status: "publish", home: true, nodes: [{ type: "group", props }] }],
});
const props = (next: Doc) => getNode(next, at)!.props!;

describe("a group's background choice", () => {
  it("reads older groups by the file they have", () => {
    expect(backgroundMode({ type: "group", props: { backgroundVideo: "assets/a.webm", backgroundImage: "assets/a.webp" } })).toBe("video");
    expect(backgroundMode({ type: "group", props: { backgroundImage: "assets/a.webp" } })).toBe("picture");
    expect(backgroundMode({ type: "group" })).toBe("");
  });

  it("keeps every file while switching, and takes them all away for a plain colour", () => {
    const start = doc({ backgroundMode: "video", backgroundVideo: "assets/a.webm", backgroundImage: "assets/a.webp", "backgroundImage@mobile": "assets/m.webp", background: "ink" });
    const slides = chooseBackground(start, at, "slideshow");
    expect(props(slides)).toMatchObject({ backgroundMode: "slideshow", backgroundVideo: "assets/a.webm", backgroundImage: "assets/a.webp" });
    expect(props(chooseBackground(slides, at, ""))).toEqual({ background: "ink" });
  });

  it("starts moving colours from the deepest site colours, but keeps chosen ones", () => {
    expect(props(chooseBackground(doc({}), at, "colours"))).toMatchObject({ gradientFrom: "ink", gradientVia: "pine", gradientTo: "clay" });
    expect(props(chooseBackground(doc({ gradientFrom: "clay", gradientTo: "paper" }), at, "colours"))).toMatchObject({ gradientFrom: "clay", gradientTo: "paper" });
  });

  it("adds a second colour to a one-colour tint, which would not move, and gives the tint back", () => {
    const colours = chooseBackground(doc({ backgroundMode: "video", gradientFrom: "ink", gradientTo: "ink" }), at, "colours");
    expect(props(colours)).toMatchObject({ gradientFrom: "ink", gradientVia: "pine", gradientTo: "ink" });
    const back = props(chooseBackground(colours, at, "video"));
    expect(back).toMatchObject({ gradientFrom: "ink", gradientTo: "ink" });
    expect(back.gradientVia ?? "").toBe("");
  });

  it("closes the gap an emptied slide leaves and records the choice with any edit", () => {
    let next = setBackgroundSlide(doc({ backgroundMode: "slideshow", backgroundImage2: "assets/2.webp", backgroundImage3: "assets/3.webp" }), at, 0, "");
    expect(props(next)).toMatchObject({ backgroundImage2: "assets/3.webp" });
    expect(props(next).backgroundImage3 ?? "").toBe("");
    next = setBackground(doc({ backgroundVideo: "assets/a.webm" }), at, {});
    expect(props(next).backgroundMode).toBe("video");
  });
});
