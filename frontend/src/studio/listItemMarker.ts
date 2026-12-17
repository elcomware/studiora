import { formatPath, getNode, parsePath, setProp, type DNode, type Doc } from "./doc";
import { allowsInlineList } from "./listLayout";
import { featureListMode } from "./featureList";

export const itemMarkers = ["", "disc", "circle", "square", "dash", "arrow", "chevron", "check", "cross", "star", "diamond"] as const;
type ItemMarkerMode = "active" | "dormant" | "hidden";

export function itemMarkerMode(doc: Doc, path: string): ItemMarkerMode {
  const item = getNode(doc, path), where = parsePath(path);
  if (item?.type !== "list-item" || !where || where.indexes.length < 2) return "hidden";
  const list = getNode(doc, formatPath({ ...where, indexes: where.indexes.slice(0, -1) }));
  if (list?.type !== "list" || featureListMode(list) === "active" || list.props?.ordered === "true" ||
      (allowsInlineList(list) && ["dot","bar","slash"].includes(list.props?.listInlineSeparator ?? ""))) {
    return item.props?.itemMarker ? "dormant" : "hidden";
  }
  return "active";
}

export function updateItemMarker(doc: Doc, path: string, snapshot: DNode, value: string): Doc {
  const item = getNode(doc, path);
  if (item !== snapshot || item.type !== "list-item" || (item.props?.itemMarker ?? "") === value ||
      !itemMarkers.some(k => k === value) || (value !== "" && itemMarkerMode(doc, path) !== "active")) return doc;
  return setProp(doc, path, "itemMarker", value);
}
