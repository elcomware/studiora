import { makeGrid, type GridSize } from "./gridShape";
import { columnWidths, insert, makeRow, spec, type Doc } from "./doc";
import type { ContainerPlacement } from "./containerPlacement";

export function insertContainer(doc: Doc, target: ContainerPlacement, choice: string, size?: GridSize) {
  const layout = choice === "group" || choice === "section" ? "stack" : choice === "group-row" ? "row" :
    choice === "group-constrained" ? "constrained" : choice === "group-wrap" ? "wrap" : "";
  const node = layout ? { ...spec("group")!.make(doc), props: { layout, ...(choice === "section" ? { tag: "section" } : {}) } } :
    choice === "adaptive-grid" ? { type: "group", props: { layout: choice, gridMinCardWidth: "240" }, children: [] } :
    choice === "grid" && size ? makeGrid(size) : columnWidths(choice) ? makeRow(choice, true) : null;
  return node ? insert(doc, target.into, node, target.index) : null;
}
