import type { DNode, Doc, TokenList } from "./doc";

// Which node props hold a slug of each token list. Spacing slugs are words
// of a box value ("md 2rem").
const tokenProps: Record<TokenList, string[]> = {
  colors: ["background", "color", "borderColor", "markerColor", "gradientFrom", "gradientVia", "gradientTo", "backgroundOverlay", "arrowColor", "activeColor"],
  fonts: ["fontFamily"],
  fontSizes: ["fontSize"],
  spacing: ["padding", "margin", "borderRadius"],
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
  if (list === "fonts") n += [b.font, b.headingFont].filter((v) => v === slug).length;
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
      if (list === "colors" && node.props?.rich) {
        for (const match of node.props.rich.matchAll(/<span\s+data-color="([a-z0-9][a-z0-9-]*)"\s*>/g))
          if (match[1] === slug) n++;
      }
      walk(node.children);
    }
  };
  for (const owner of [...(doc.pages ?? []), ...(doc.parts ?? []), ...(doc.templates ?? [])]) walk(owner.nodes);
  count(doc.tokens.body);
  for (const m of Object.values(doc.tokens.elements ?? {})) count(m);
  return n;
}
