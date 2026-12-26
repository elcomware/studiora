/** The window holds one page, the app. A link that is clicked, or a link or
 * file that is dropped, must never replace it. */
export function stayOnPage(target: Document = document) {
  const click = (event: Event) => {
    if (event.target instanceof Element && event.target.closest("a[href]:not([download])")) event.preventDefault();
  };
  target.addEventListener("click", click);
  target.addEventListener("auxclick", click);
  const writes = (event: DragEvent) => event.target instanceof Element &&
    !!event.target.closest('input, textarea, [contenteditable="true"]') && !event.dataTransfer?.types.includes("Files");
  target.addEventListener("dragover", (event) => {
    if (event.defaultPrevented || writes(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "none";
  });
  target.addEventListener("drop", (event) => { if (!writes(event)) event.preventDefault(); });
}
