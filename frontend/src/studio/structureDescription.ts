import type { useText } from "../i18n/InterfaceLanguage";
import { columnLayouts, layoutOf, type DNode } from "./doc";
import { gridSizeOf } from "./gridShape";

export function isRowStack(node: DNode): boolean {
  return node.type === "group" && node.props?.layout === "stack" &&
    (node.children?.length ?? 0) > 1 && node.children!.every(child => child.type === "columns");
}

type Labels = Pick<ReturnType<typeof useText>, "text" | "caption" | "number">;

function elementCount(count: number, { text, number }: Labels) {
  return count === 1 ? text("studio.structureElementOne") :
    text("studio.structureElementCount", { count: number.format(count) });
}

export function describeStructureNode(node: DNode, labels: Labels): string {
  const { text, caption, number } = labels;
  if (node.type === "group") {
    const layout = node.props?.layout;
    const grid = gridSizeOf(node);
    if (grid) return `${text("containers.addGrid")} · ${number.format(grid.columns)} × ${number.format(grid.rows)}`;
    if (node.props?.gridCell === "true") return text("containers.gridCell");
    const kind = isRowStack(node) ? caption("Stack of rows") : layout === "wrap" ? text("containers.addWrap") : layout === "row" ? text("inspector.kindRow") :
      layout === "constrained" ? text("inspector.kindConstrained") : text("inspector.kindStack");
    const tag = node.props?.tag;
    return [tag && tag !== "div" ? `<${tag}>` : "", kind, elementCount(node.children?.length ?? 0, labels)]
      .filter(Boolean).join(" · ");
  }
  if (node.type === "column") {
    const width = node.props?.width;
    if (width) return text("studio.structureWidth", { width });
    return text("studio.structureFlexible");
  }
  if (node.type !== "columns") return "";

  const count = node.children?.length ?? 0;
  const layout = columnLayouts.find((entry) => entry.id === layoutOf(node));
  // Equal presets already include the count in their localized name.
  if (layout && !layout.id.includes("-")) return caption(layout.label);
  const cells = count === 1 ? text("studio.structureCellOne") :
    text("studio.structureCellCount", { count: number.format(count) });
  return `${layout ? caption(layout.label) : text("studio.structureCustomLayout")} · ${cells}`;
}
