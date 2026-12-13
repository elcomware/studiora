import styleGo from "../../../internal/domain/design/style.go?raw";
import { describe, expect, it } from "vitest";
import { inheritedStyle, styleCount, styleKey, styleProps, wholeProps } from "./styles";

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

  it("mirror design.WholeProps", () => {
    const list = /var WholeProps = \[\]string\{([^}]*)\}/.exec(styleGo)![1];
    expect(wholeProps).toEqual(list.match(/"([^"]*)"/g)!.map((q) => q.slice(1, -1)));
  });

  it("device keys and inheritance (mobile first)", () => {
    expect(styleKey("padding", "")).toBe("padding");
    expect(styleKey("padding", "tablet")).toBe("padding@tablet");
    const n = { type: "group", props: { padding: "1rem", "padding@tablet": "2rem", color: "accent" } };
    expect(inheritedStyle(n, "padding", "")).toBe("");
    expect(inheritedStyle(n, "padding", "tablet")).toBe("1rem");
    expect(inheritedStyle(n, "padding", "desktop")).toBe("2rem");
    expect(inheritedStyle(n, "color", "desktop")).toBe("accent");
    expect(styleCount(n, "")).toBe(2);
    expect(styleCount(n, "tablet")).toBe(1);
    expect(styleCount(n, "desktop")).toBe(0);
  });
});
