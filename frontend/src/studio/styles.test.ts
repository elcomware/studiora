import styleGo from "../../../internal/domain/design/style.go?raw";
import { describe, expect, it } from "vitest";
import { inspectorStyleTab, inheritedStyle, matchesRenderedStyle, previewStyleDevice, styleCount, styleKey, styleProps, wholeProps } from "./styles";

// The Go table is the authority: same keys, kinds and allowed values.
describe("style properties", () => {
  it("mirror design.StyleProps", () => {
    const table = /var StyleProps = map\[string\]StyleProp\{([\s\S]*?)\n\}/.exec(styleGo)![1];
    const goProps = [...table.matchAll(/"(\w+)":\s*\{Kind: Kind(\w+)(?:, Values: \[\]string\{([^}]*)\})?/g)].map((m) => ({
      key: m[1],
      kind: m[2][0].toLowerCase() + m[2].slice(1),
      values: m[3] ? m[3].match(/"([^"]*)"/g)!.map((q) => q.slice(1, -1)) : undefined,
    }));
    expect(goProps.length).toBeGreaterThan(15);
    const ts = Object.fromEntries(styleProps.map((p) => [p.key, p]));
    expect(Object.keys(ts).sort()).toEqual(goProps.map((p) => p.key).sort());
    for (const g of goProps) {
      expect(ts[g.key].kind, g.key).toBe(g.kind);
      expect(ts[g.key].values, g.key).toEqual(g.values);
    }
  });

  it("gives every authored style one Inspector lens", () => {
    const tabs = (keys: string[]) => keys.map(inspectorStyleTab);
    expect(tabs(["boxWidth", "boxHeight", "minWidth", "maxHeight", "padding", "margin", "hidden"]))
      .toEqual(Array(7).fill("layout"));
    expect(tabs(["background", "backgroundVideo", "fontFamily", "gradientAngle", "shadow", "borderRadius"]))
      .toEqual(Array(6).fill("appearance"));
    expect(tabs(["rotate", "animation", "animationDelay"])).toEqual(Array(3).fill("motion"));
    expect(styleProps.every(({ key }) => ["layout", "appearance", "motion"].includes(inspectorStyleTab(key)))).toBe(true);
  });

  it("inherits spacing from side, axis and shorthand without taking mobile into desktop", () => {
    const node = { type: "button", props: {
      padding: "2px 4px 8px 12px", paddingX: "16px", "paddingLeft@mobile": "6px",
      "padding@tablet": "18px 24px", "marginTop@desktop": "-6px",
    } };
    expect(inheritedStyle(node, "paddingLeft", "mobile")).toBe("16px");
    expect(inheritedStyle(node, "paddingX", "mobile")).toBe("16px");
    expect(inheritedStyle(node, "paddingTop", "mobile")).toBe("2px");
    expect(inheritedStyle(node, "paddingBottom", "mobile")).toBe("8px");
    expect(inheritedStyle(node, "paddingLeft", "desktop")).toBe("24px");
    expect(inheritedStyle(node, "paddingY", "desktop")).toBe("18px");
    expect(matchesRenderedStyle(node, "paddingX", "", "mobile")).toBe(false);
    expect(matchesRenderedStyle(node, "paddingRight", "", "mobile")).toBe(true);
    expect(matchesRenderedStyle(node, "paddingRight", "", "desktop")).toBe(false);
    expect(matchesRenderedStyle(node, "margin", "", "desktop")).toBe(false);
  });

  it("mirror design.WholeProps", () => {
    const list = /var WholeProps = \[\]string\{([^}]*)\}/.exec(styleGo)![1];
    expect(wholeProps).toEqual(list.match(/"([^"]*)"/g)!.map((q) => q.slice(1, -1)));
  });

  it("device keys and inheritance (mobile first)", () => {
    expect(styleKey("padding", "")).toBe("padding");
    expect(styleKey("padding", "tablet")).toBe("padding@tablet");
    expect(styleKey("padding", "mobile")).toBe("padding@mobile");
    const n = { type: "group", props: { padding: "1rem", "padding@mobile": "0.5rem", "padding@tablet": "2rem", color: "accent" } };
    expect(inheritedStyle(n, "padding", "")).toBe("");
    expect(inheritedStyle(n, "padding", "mobile")).toBe("1rem");
    expect(inheritedStyle(n, "padding", "tablet")).toBe("1rem");
    expect(inheritedStyle(n, "padding", "desktop")).toBe("2rem");
    expect(inheritedStyle(n, "color", "desktop")).toBe("accent");
    expect(styleCount(n, "")).toBe(2);
    expect(styleCount(n, "mobile")).toBe(1);
    expect(styleCount(n, "tablet")).toBe(1);
    expect(styleCount(n, "desktop")).toBe(0);
    expect([599.99, 600, 1024].map(previewStyleDevice)).toEqual(["mobile", "tablet", "desktop"]);
    expect(matchesRenderedStyle(n, "padding", "", "mobile")).toBe(false);
    expect(matchesRenderedStyle(n, "padding", "mobile", "mobile")).toBe(true);
    expect(matchesRenderedStyle(n, "padding", "mobile", "tablet")).toBe(false);
    expect(matchesRenderedStyle(n, "color", "", "mobile")).toBe(true);
    expect(matchesRenderedStyle(n, "padding", "", "desktop")).toBe(false);
  });
});
