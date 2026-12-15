// Which schema features Studio offers. A feature is switched on only when
// both targets compile it or report it in Compatibility (AGENTS.md: never
// a control that silently does nothing). Codex says when, in
// ../studiora-codex/docs/agents/codex.md, field by field; flip the switch
// here and add the e2e step in the same commit.
export const ready = {
  // S1 box styles (R3): both targets compile them (stylecss, 2026-12-13).
  boxStyles: true,
  // S5 region depth (R16) and website settings (R15): both targets
  // compile them (X5, merged 2026-12-13; contract §2.5).
  regionDepth: true,
  siteSettings: true,
  // S6b (R18 element defaults, rotation and entrance animation; R21
  // anchors, map and video embeds): waiting for Codex (X6, contract §2.7).
  s6b: true,
  // S7 (R19, ADR 0015): posts, breadcrumbs, mega menu, widget and post
  // element defaults (X7, contract §2.8).
  s7: true,
  // Authors can design layouts regardless of which destination can use them.
  storefront: true,
};
