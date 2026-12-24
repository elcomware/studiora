import { insert, primaryLanguage, type Doc } from "./doc";

// The rail is ordinary authored content, not a new persisted block kind.
// Its standard typed placement and child menu stay editable in Structure.
export function findFloatingRail(doc: Doc, footer: string): string {
  const part = doc.parts?.find((p) => p.id === footer && p.area === "footer");
  const index = part?.nodes?.findIndex((n) =>
    n.type === "group" && n.props?.tag === "aside" && n.props.position === "fixed" &&
    n.children?.some((child) => child.type === "menu"),
  ) ?? -1;
  return index < 0 ? "" : `part:${footer}/${index}`;
}

export function floatingRailBlocker(doc: Doc, footer: string, menu: string): "footer" | "menu" | "" {
  if (!doc.parts?.some((p) => p.id === footer && p.area === "footer")) return "footer";
  const items = doc.menus?.find((m) => m.id === menu)?.items ?? [];
  const published = new Set(doc.pages?.filter((p) => p.status === "publish").map((p) => p.id));
  return items.length && items.length <= 6 && items.every((item) =>
    item.label.trim() && !item.items?.length && (item.page ? published.has(item.page) : item.url && item.url !== "#"),
  ) ? "" : "menu";
}

export function addFloatingRail(doc: Doc, footer: string, menu: string) {
  if (floatingRailBlocker(doc, footer, menu) || findFloatingRail(doc, footer)) return null;
  const rtl = doc.site?.direction === "rtl" || /^(ar|fa|he|ur)(-|$)/i.test(primaryLanguage(doc));
  const { text, background } = doc.tokens.base;
  return insert(doc, `part:${footer}`, {
    type: "group",
    props: {
      tag: "aside", layout: "stack", position: "fixed", offsetBottom: "4.25rem",
      [rtl ? "offsetLeft" : "offsetRight"]: "1rem", zIndex: "30",
      hidden: "true", "hidden@desktop": "false", boxWidth: "10rem", padding: "0.5rem",
      fontSize: "0.875rem", background, color: text, borderColor: text,
      borderWidth: "1px", borderStyle: "solid", borderRadius: "6px",
    },
    children: [{ type: "menu", props: { menu, orientation: "vertical", overlay: "never" } }],
  });
}
