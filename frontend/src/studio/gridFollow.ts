import { formatPath, getNode, parsePath, setProp, type DNode, type Doc } from "./doc";
import { readGridPlacement } from "./gridPlacement";
import { gridSizeOf } from "./gridShape";

type FollowControl = "hidden" | "eligible" | "unavailable" | "dormant";
const allowedBridgeProps = new Set(["gridCell", "gridColumnSpan", "gridRowSpan"]);
const desktopBoxProps = new Set(["containerWidth", "boxWidth", "minWidth", "maxWidth",
  "padding", "paddingLeft", "paddingRight", "paddingX", "margin", "marginLeft", "marginRight", "marginX",
  "borderWidth", "position", "offsetLeft", "offsetRight", "advancedCss"]);
function hasDesktopBox(node: DNode): boolean {
  return Object.entries(node.props ?? {}).some(([key, value]) => {
    const [base, device] = key.split("@", 2);
    return !!value && (!device || device === "desktop") && desktopBoxProps.has(base);
  });
}

export function gridFollowControl(doc: Doc, path: string): FollowControl {
  const selected = getNode(doc, path), size = gridSizeOf(selected);
  if (!selected || !size) return "hidden";
  const wanted = selected.props?.gridFollowParentColumns === "true";
  const unavailable = wanted ? "dormant" : "unavailable";
  const where = parsePath(path);
  if (!where || where.indexes.length < 3) return wanted ? "dormant" : "hidden";
  const outer = getNode(doc, formatPath({ ...where, indexes: where.indexes.slice(0, -2) }));
  const index = where.indexes[where.indexes.length - 2];
  const bridge = outer?.children?.[index];
  if (!outer || !gridSizeOf(outer) || bridge?.type !== "group" || bridge.props?.gridCell !== "true") {
    return wanted ? "dormant" : "hidden";
  }
  const placement = readGridPlacement(outer);
  const span = placement?.spans.find(slot => slot.at === index);
  if (!span || span.columns < 2 || placement?.covered.has(index) || span.columns !== size.columns ||
      bridge.children?.length !== 1 || bridge.children[0] !== selected ||
      Object.keys(bridge.props ?? {}).some(key => bridge.props?.[key] !== undefined && !allowedBridgeProps.has(key)) ||
      selected.props?.imageTextLayout || selected.props?.galleryLayout || selected.props?.pricingData ||
      hasDesktopBox(selected) || !readGridPlacement(selected)) {
    return unavailable;
  }
  return "eligible";
}

export function updateGridFollow(doc: Doc, path: string, snapshot: DNode, active: boolean): Doc {
  const current = getNode(doc, path);
  if (!current || current !== snapshot || !gridSizeOf(current) ||
      active === (current.props?.gridFollowParentColumns === "true") ||
      (active && gridFollowControl(doc, path) !== "eligible")) return doc;
  return setProp(doc, path, "gridFollowParentColumns", active ? "true" : "");
}
