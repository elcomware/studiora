import { describe, expect, it } from "vitest";
import { linkOf, ownEdges, spacingEdit } from "./spacingModel";

type Props = Record<string, string>;
const apply = (props: Props, changes: Props) => Object.fromEntries(Object.entries({ ...props, ...changes }).filter(([, value]) => value));

describe("editing a box by its edges", () => {
  it("sets all, opposite or single edges", () => {
    expect(apply({ paddingX: "4px", paddingLeft: "9px" }, spacingEdit({}, "padding", "Top", "", "8px", "all"))).toEqual({ padding: "8px" });
    expect(apply({ paddingLeft: "9px", paddingTop: "1px" }, spacingEdit({}, "padding", "Right", "", "8px", "pairs"))).toEqual({ paddingX: "8px", paddingTop: "1px" });
    expect(apply({ margin: "2px" }, spacingEdit({ margin: "2px" }, "margin", "Left", "tablet", "8px", "each"))).toEqual({ margin: "2px", "marginLeft@tablet": "8px" });
  });

  it("empties only the edges asked for, whatever setting covered them", () => {
    const props = { padding: "1px 2px 3px", "padding@tablet": "7px" };
    const one = apply(props, spacingEdit(props, "padding", "Left", "", "", "each"));
    expect(ownEdges(one, "padding", "")).toEqual({ Top: "1px", Right: "2px", Bottom: "3px", Left: "" });
    expect(one["padding@tablet"]).toBe("7px");
    const pair = apply(props, spacingEdit(props, "padding", "Left", "", "", "pairs"));
    expect(ownEdges(pair, "padding", "")).toEqual({ Top: "1px", Right: "", Bottom: "3px", Left: "" });
    expect(apply(props, spacingEdit(props, "padding", "Top", "", "", "all"))).toEqual({ "padding@tablet": "7px" });
  });

  it("takes several lengths in one field as the whole box", () => {
    const next = apply({ paddingLeft: "9px" }, spacingEdit({ paddingLeft: "9px" }, "padding", "Top", "", "1rem 2rem", "each"));
    expect(next).toEqual({ padding: "1rem 2rem" });
    expect(ownEdges(next, "padding", "").Left).toBe("2rem");
  });

  it("starts with opposite edges linked only where none differ", () => {
    expect(linkOf({ padding: "4px 8px", "marginX@mobile": "2px" })).toBe("pairs");
    expect(linkOf({ padding: "4px", "paddingLeft@mobile": "2px" })).toBe("each");
  });
});
