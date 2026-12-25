import { backgroundChoiceProps } from "./backgroundChoice";
import { getNode, sameNode, setProp, type DNode, type Doc } from "./doc";
import { supportsInspectorStyle } from "./inspectorCapabilities";
import { styleSections } from "./styles";

// A look is everything on the Appearance tab plus the spacing. Size, place,
// visibility and content stay with each element.
const look = new Set(styleSections.filter((section) => section.tab === "appearance" || section.label === "Spacing")
  .flatMap((section) => section.props.map((prop) => prop.key)));
const own = new Set(["style", "labelIcon", "labelIconPosition", "labelIconGap", "labelIconSize", ...backgroundChoiceProps]);

/** Gives an element the look of a copied one, replacing its own. */
export function pasteLook(doc: Doc, path: string, from: DNode): Doc {
  const node = getNode(doc, path);
  if (!node) return doc;
  const belongs = (key: string) => {
    const base = key.split("@")[0];
    return look.has(base) && supportsInspectorStyle(node, base) || own.has(key) && node.type === from.type;
  };
  let next = doc;
  for (const key of Object.keys(node.props ?? {})) if (belongs(key) && !from.props?.[key]) next = setProp(next, path, key, "");
  for (const [key, value] of Object.entries(from.props ?? {})) if (value && belongs(key)) next = setProp(next, path, key, value);
  return next;
}

/** Pastes into the newest design: a save may have replaced the one the command
 * was built from. Null when the element is no longer the chosen one. */
export function pasteLookLatest(latest: Doc, shown: Doc, path: string, from: DNode): Doc | null {
  const node = getNode(latest, path);
  return node && sameNode(node, getNode(shown, path)) ? pasteLook(latest, path, from) : null;
}
