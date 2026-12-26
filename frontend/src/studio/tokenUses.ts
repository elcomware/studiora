import type { DNode, Doc, TokenList } from "./doc";
import { spacingFacets } from "./spacingModel";

// Which node props hold a slug of each token list. Spacing slugs are words
// of a box value ("md 2rem").
const tokenProps: Record<TokenList, string[]> = {
  colors: ["background", "color", "borderColor", "markerColor", "gradientFrom", "gradientVia", "gradientTo", "backgroundOverlay", "arrowColor", "activeColor", "lineColor", "toggleColor", "tabsColor", "choiceColor", "viewerBackground", "viewerColor", "viewerAccent", "viewerMat"],
  fonts: ["fontFamily"],
  fontSizes: ["fontSize"],
  spacing: ["borderRadius", "borderWidth", ...["padding", "margin"].flatMap((box) => ["", ...spacingFacets].map((facet) => box + facet))],
};

// tokenUses counts what refers to a token: the base style and node props
// (responsive variants included), so a token in use is never removed.
export function tokenUses(doc: Doc, list: TokenList, slug: string): number {
  const b = doc.tokens.base;
  let n = 0;
  if (list === "colors") {
    n += [b.background, b.text, doc.site?.scrollbar?.thumb, doc.site?.scrollbar?.track].filter((v) => v === slug).length;
    for (const style of doc.dividerStyles ?? []) n += Number(style.token === slug);
    for (const style of doc.listStyles ?? []) for (const level of style.levels)
      n += Number(level.bullets?.color === slug) + Number(level.numbers?.color === slug);
  }
  if (list === "fonts") n += [b.font, b.headingFont, ...(doc.site?.locales ?? []).map((locale) => locale.font)].filter((v) => v === slug).length;
  const word = { colors: "color", fonts: "font", fontSizes: "size", spacing: "" }[list];
  const keys = tokenProps[list];
  const count = (props: Record<string, string | undefined> | null | undefined) => {
    for (const [k, v] of Object.entries(props ?? {})) {
      if (!keys.includes(k.split("@")[0])) continue;
      if (v && (list === "spacing" ? v.split(/\s+/).includes(slug) : v === slug)) n++;
    }
  };
  const walk = (nodes: DNode[] | null | undefined) => {
    for (const node of nodes ?? []) {
      count(node.props);
      // Escaped text never holds a plain quote, so this only finds spans.
      if (word && node.props?.rich) n += node.props.rich.split(` data-${word}="${slug}"`).length - 1;
      walk(node.children);
    }
  };
  for (const owner of [...(doc.pages ?? []), ...(doc.parts ?? []), ...(doc.templates ?? [])]) walk(owner.nodes);
  count(doc.tokens.body);
  for (const m of Object.values(doc.tokens.elements ?? {})) count(m);
  return n;
}
