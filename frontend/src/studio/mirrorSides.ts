import type { DNode, Props } from "./doc";

const paired: Record<string, string> = {
  paddingLeft: "paddingRight", marginLeft: "marginRight", offsetLeft: "offsetRight",
  paddingRight: "paddingLeft", marginRight: "marginLeft", offsetRight: "offsetLeft",
};
const sided = new Set(["textAlign", "align", "captionAlign", "borderSides", "backgroundPosition", "animation"]);
const swapSides = (value: string) => value.replace(/\b(left|right)\b/g, (side) => side === "left" ? "right" : "left");

/** A background picture that fills its box is framed on its subject, not its
 * side; one drawn at its own size decorates a side. */
function decorates(props: Props) {
  return Object.entries(props).some(([key, value]) => key.startsWith("backgroundWidth") && !!value ||
    key.startsWith("backgroundSize") && (value === "contain" || value === "auto"));
}

function mirrorValue(name: string, value: string): string {
  if (sided.has(name)) return swapSides(value);
  if (name === "gradientAngle") return String((360 - Number.parseFloat(value)) % 360);
  // Four values run top, right, bottom, left; corners start at the top left.
  const box = value.trim().split(/\s+/);
  if (box.length !== 4) {
    return name === "borderRadius" && box.length > 1 ? [box[1], box[0], box[1], box[2] ?? box[0]].join(" ") : value;
  }
  if (name === "borderRadius") return [box[1], box[0], box[3], box[2]].join(" ");
  if (name === "padding" || name === "margin" || name === "borderWidth") return [box[0], box[3], box[2], box[1]].join(" ");
  return value;
}

/** Swaps what the author placed by left and right, for a page that reads the
 * other way. Rows, columns, lists and icons follow the page by themselves, and
 * a picture keeps the part of it that shows. */
export function mirrorSides<T extends DNode[] | null | undefined>(nodes: T): T {
  return nodes?.map((node) => {
    const props = node.props ?? {};
    const mirrored = Object.fromEntries(Object.entries(props).map(([key, value]) => {
      const [name, device] = key.split("@");
      if (!value || name === "backgroundPosition" && !decorates(props)) return [key, value];
      return [(paired[name] ?? name) + (device ? `@${device}` : ""), paired[name] ? value : mirrorValue(name, value)];
    }));
    return { ...node, ...(node.props && { props: mirrored }), ...(node.children && { children: mirrorSides(node.children) }) };
  }) as T;
}
