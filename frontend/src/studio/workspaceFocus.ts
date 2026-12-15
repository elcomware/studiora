/** Cycle through the visible editing regions, not every command or field. */
export function moveWorkspaceFocus(doc: Document, backwards: boolean): boolean {
  const studio = doc.querySelector(".studio");
  if (!studio) return false;

  const candidates = [
    [".ribbon", '[role="tab"][aria-selected="true"], .ribbon-file'],
    [".pages", '[data-outline-path][aria-current="true"], [aria-current="page"], .rail-toggle'],
    [".stage", ".canvas-input-plane, iframe.canvas"],
    [".inspector", '[role="tab"][aria-selected="true"], .rail-toggle'],
  ] as const;

  const regions = candidates.flatMap(([selector, targets]) => {
    const region = studio.querySelector<HTMLElement>(selector);
    if (!region?.getClientRects().length || region.closest("[hidden]")) return [];
    const entry = targets.split(", ").map(target => region.querySelector<HTMLElement>(target))
      .find(node => node?.getClientRects().length && !node.closest("[hidden], [inert]"));
    return entry ? [{ region, entry }] : [];
  });
  if (!regions.length) return false;

  // Even when the keyboard event originated inside the iframe, its active
  // element in the host document is the frame and belongs to the stage.
  const current = regions.findIndex(({ region }) => region.contains(doc.activeElement));
  const next = current < 0 ? (backwards ? regions.length - 1 : 0) :
    (current + (backwards ? -1 : 1) + regions.length) % regions.length;
  regions[next].entry.focus({ preventScroll: true });
  return true;
}
