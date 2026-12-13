// Which schema features Studio offers. A feature is switched on only when
// both targets compile it or report it in Compatibility (AGENTS.md: never
// a control that silently does nothing). Codex says when, in
// ../studiora-codex/docs/agents/codex.md, field by field; flip the switch
// here and add the e2e step in the same commit.
export const ready = {
  // S1 box styles (R3): both targets compile them (stylecss, 2026-12-13).
  boxStyles: true,
  // S5 region depth (R16) and website settings (R15): waiting for Codex
  // to compile them in both targets (contract §2.5).
  regionDepth: false,
  siteSettings: false,
};
