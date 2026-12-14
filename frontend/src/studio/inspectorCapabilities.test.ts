import { describe, expect, it } from "vitest";
import { authoredInspectorStyle, inspectorFieldTab, supportsInspectorStyle } from "./inspectorCapabilities";

describe("selection-specific styling", () => {
  it("offers typography on headings and containers, not images or video", () => {
    expect(supportsInspectorStyle({ type: "heading" }, "fontSize")).toBe(true);
    expect(supportsInspectorStyle({ type: "group" }, "fontFamily")).toBe(true);
    for (const type of ["image", "video", "site-logo", "post-image"]) {
      expect(supportsInspectorStyle({ type }, "fontSize")).toBe(false);
      expect(supportsInspectorStyle({ type }, "borderRadius")).toBe(true);
    }
  });
  it("scopes decorative layers to boxes and limits background video to supported renderers", () => {
    expect(supportsInspectorStyle({ type: "heading" }, "backgroundImage")).toBe(false);
    expect(supportsInspectorStyle({ type: "heading" }, "texture")).toBe(false);
    expect(supportsInspectorStyle({ type: "group" }, "backgroundImage")).toBe(true);
    expect(supportsInspectorStyle({ type: "table" }, "backgroundVideo")).toBe(true);
    expect(supportsInspectorStyle({ type: "list" }, "backgroundVideo")).toBe(false);
    expect(supportsInspectorStyle({ type: "table-cell" }, "padding")).toBe(false);
  });
  it("avoids native size duplicates but still exposes an old override for clearing", () => {
    const image = { type: "image", props: { width: "75%", "boxWidth@mobile": "100%" } };
    expect(supportsInspectorStyle(image, "boxWidth")).toBe(false);
    expect(authoredInspectorStyle(image, "boxWidth", "mobile")).toBe(true);
    expect(authoredInspectorStyle(image, "boxWidth", "desktop")).toBe(false);
    expect(supportsInspectorStyle({ type: "spacer" }, "boxHeight")).toBe(false);
  });
});

describe("element property location", () => {
  it("separates media files, shape, and playback", () => {
    expect(inspectorFieldTab("video", "src")).toBe("content");
    expect(inspectorFieldTab("video", "poster")).toBe("content");
    expect(inspectorFieldTab("video", "ratio")).toBe("layout");
    expect(inspectorFieldTab("video", "autoplay")).toBe("motion");
    expect(inspectorFieldTab("video", "loop")).toBe("motion");
  });

  it("keeps structural widths in Layout and moves slideshow controls to their respective tabs", () => {
    expect(inspectorFieldTab("image", "width")).toBe("layout");
    expect(inspectorFieldTab("column", "width")).toBe("layout");
    expect(inspectorFieldTab("button", "style")).toBe("appearance");
    expect(inspectorFieldTab("slideshow", "arrows")).toBe("appearance");
    expect(inspectorFieldTab("slideshow", "transition")).toBe("motion");
    expect(inspectorFieldTab("button", "url")).toBe("content");
    expect(inspectorFieldTab("heading", "level")).toBe("content");
  });
});
