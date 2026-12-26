import { usedFilterLabels } from "./cardFilter";
import { formatPath, getNode, nodesInScope, parsePath, setProp, type DNode, type Doc, type Props } from "./doc";

// Mirrors design.PhotoViewers: how a group's photos open.
export type PhotoViewer = "" | "panel" | "wide" | "toolbar" | "simple";
export const photoViewers: PhotoViewer[] = ["", "panel", "wide", "toolbar", "simple"];
export const viewerColours = ["viewerBackground", "viewerColor", "viewerAccent", "viewerMat"] as const;
/** The filterShow of a button that brings everything back. */
export const everything = "*";

const some = (node: DNode, test: (node: DNode) => boolean): boolean => test(node) || !!node.children?.some(child => some(child, test));

/** A group with photos in it, or one whose photos already open. */
export const canOpenPhotos = (node: DNode): boolean =>
  node.type === "group" && (!!node.props?.photoViewer || some(node, child => child.type === "image"));

const set = (doc: Doc, path: string, values: Props): Doc =>
  Object.entries(values).reduce((next, [key, value]) => setProp(next, path, key, value ?? ""), doc);

/** Chooses a look; "" takes the viewer's other settings away with it. */
export function choosePhotoViewer(doc: Doc, path: string, look: PhotoViewer): Doc {
  if (getNode(doc, path)?.type !== "group") return doc;
  return look ? setProp(doc, path, "photoViewer", look)
    : set(doc, path, Object.fromEntries(["photoViewer", "viewerSign", "viewerOriginal", ...viewerColours].map(key => [key, ""])));
}

/** The labels of the filtered group that a button or text at path works for:
 * the nearest one around it. The visitors' script looks for them the same way. */
export function filterLabelsNear(doc: Doc, path: string): string[] | undefined {
  const scope = parsePath(path);
  while (scope?.indexes.length) {
    scope.indexes.pop();
    const owner = getNode(doc, formatPath(scope));
    const groups: DNode[] = [];
    for (const root of owner ? [owner] : nodesInScope(doc, scope)) some(root, node => {
      if (node.type === "group" && node.props?.filterCards === "true") groups.push(node);
      return false;
    });
    if (groups.length) return groups.length === 1 ? usedFilterLabels(groups[0]) : undefined;
  }
  return undefined;
}

/** A button filters or leads somewhere, not both. */
export function setFilterButton(doc: Doc, path: string, label: string): Doc {
  if (getNode(doc, path)?.type !== "button") return doc;
  return set(doc, path, label ? { filterShow: label, page: "", pageAnchor: "", url: "", download: "", downloadOpen: "", sendChoices: "" } : { filterShow: "" });
}
