// A drag on a number edits the design at every step so that the page follows
// the pointer. Undo should take back the whole drag, not one pixel of it.
let dragging = false;
let recorded = false;

export function beginDrag() { dragging = true; recorded = false; }
export function endDrag() { dragging = false; }

/** True for every edit of a drag after its first, which holds the undo step. */
export function continuesDrag(): boolean {
  if (!dragging) return false;
  const again = recorded;
  recorded = true;
  return again;
}
