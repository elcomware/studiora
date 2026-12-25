import { describe, expect, it } from "vitest";
import { mirrorSides } from "./mirrorSides";

const props = (values: Record<string, string>) => mirrorSides([{ type: "group", props: values }])[0].props;

describe("mirroring a page for the other reading direction", () => {
  it("swaps sides on every screen size and keeps the rest", () => {
    expect(props({ textAlign: "left", "textAlign@desktop": "right", "gradientAngle@tablet": "90", gradientAngle: "0", paddingLeft: "large",
      "offsetRight@desktop": "2rem", borderSides: "left", animation: "slide-left", text: "left alone", rotate: "5" }))
      .toEqual({ textAlign: "right", "textAlign@desktop": "left", "gradientAngle@tablet": "270", gradientAngle: "0", paddingRight: "large",
        "offsetLeft@desktop": "2rem", borderSides: "right", animation: "slide-right", text: "left alone", rotate: "5" });
  });

  it("swaps boxes and corners", () => {
    expect(props({ padding: "1rem 2rem 3rem 4rem", margin: "0 auto", borderRadius: "1px 2px 3px 4px" }))
      .toEqual({ padding: "1rem 4rem 3rem 2rem", margin: "0 auto", borderRadius: "2px 1px 4px 3px" });
    expect(props({ borderRadius: "1px 2px" })!.borderRadius).toBe("2px 1px 2px 1px");
    expect(props({ borderRadius: "1px 2px 3px" })!.borderRadius).toBe("2px 1px 2px 3px");
  });

  it("keeps a photo on its subject and moves a decoration", () => {
    expect(props({ backgroundPosition: "top left", imagePosition: "left" })).toEqual({ backgroundPosition: "top left", imagePosition: "left" });
    expect(props({ backgroundPosition: "top left", backgroundWidth: "8rem" })!.backgroundPosition).toBe("top right");
  });
});
