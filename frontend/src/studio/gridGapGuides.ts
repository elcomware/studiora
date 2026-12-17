export type GridGapAxis = "row" | "column" | "both";
export type GridGapGuide = { path: string; axis: GridGapAxis };

type Box = { left: number; top: number; width: number; height: number };
type Band = Box & { axis: "row" | "column" };

function tracks(value: string): number[] {
  const values = value.trim().split(/\s+/);
  return values.every(v => /^(?:\d+(?:\.\d+)?|\.\d+)px$/.test(v)) ? values.map(parseFloat) : [];
}

function gap(value: string, extent: number): number {
  const raw = Number.parseFloat(value);
  return Number.isFinite(raw) && raw > 0 ? value.endsWith("%") ? extent * raw / 100 : raw : 0;
}

export function gridGapBands(box: Box, rows: number[], columns: number[], rowGap: number, columnGap: number, direction: string, axis: GridGapAxis): Band[] {
  const bands: Band[] = [];
  const add = (kind: "row" | "column", sizes: number[], width: number) => {
    if (!width || (axis !== "both" && axis !== kind)) return;
    let offset = 0;
    for (const size of sizes.slice(0, -1)) {
      offset += size;
      bands.push(kind === "row" ? { ...box, axis: kind, top: box.top + offset, height: width } :
        { ...box, axis: kind, left: box.left + (direction === "rtl" ? box.width - offset - width : offset), width });
      offset += width;
    }
  };
  add("row", rows, rowGap);
  add("column", columns, columnGap);
  return bands;
}

// The overlay lives in the reachable canvas frame only, outside its rendered
// body, so it is neither a selectable node nor part of the author's document.
export function watchGridGapGuides(doc: Document, path: string, axis: GridGapAxis): () => void {
  const win = doc.defaultView;
  if (!win || !doc.body) return () => {};
  const layer = doc.createElement("div");
  layer.setAttribute("data-canvas-grid-gaps", "");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", pointerEvents: "none", overflow: "hidden", zIndex: "500" });
  doc.documentElement.append(layer);
  const selector = `[data-studiora-grid][data-studiora="${CSS.escape(path)}"]`;
  let measured: Element | null = null;
  let animation: number | undefined;
  function paint() {
    animation = undefined;
    const grid = doc.querySelector(selector);
    if (grid !== measured) {
      resize.disconnect();
      if (grid) resize.observe(grid);
      measured = grid;
    }
    if (!grid || !grid.getClientRects().length) { layer.replaceChildren(); return; }
    const style = win!.getComputedStyle(grid), rect = grid.getBoundingClientRect();
    if (style.display !== "grid" || style.writingMode !== "horizontal-tb") { layer.replaceChildren(); return; }
    const px = (v: string) => Number.parseFloat(v) || 0;
    const x = px(style.paddingLeft) + px(style.borderLeftWidth);
    const y = px(style.paddingTop) + px(style.borderTopWidth);
    const width = Math.max(0, rect.width - x - px(style.paddingRight) - px(style.borderRightWidth));
    const height = Math.max(0, rect.height - y - px(style.paddingBottom) - px(style.borderBottomWidth));
    const bands = gridGapBands({left:rect.left + x,top:rect.top + y,width,height},
      tracks(style.gridTemplateRows), tracks(style.gridTemplateColumns), gap(style.rowGap,height), gap(style.columnGap,width), style.direction, axis);
    layer.replaceChildren(...bands.map(band => {
      const mark = doc.createElement("div");
      mark.setAttribute("data-grid-gap-band", band.axis);
      Object.assign(mark.style, { position:"absolute", left:`${band.left}px`, top:`${band.top}px`,
        width:`${band.width}px`, height:`${band.height}px`, pointerEvents:"none", boxSizing:"border-box",
        border:"1px solid rgba(56,88,233,.45)", background:"rgba(56,88,233,.19)" });
      return mark;
    }));
  }
  const queue = () => { if (animation === undefined) animation = requestAnimationFrame(paint); };
  const resize = new ResizeObserver(queue);
  const mutate = new MutationObserver(queue);
  mutate.observe(doc.body, { subtree:true, childList:true, attributes:true });
  mutate.observe(doc.documentElement, { attributes:true, attributeFilter:["dir"] });
  win.addEventListener("resize", queue);
  win.addEventListener("scroll", queue, true);
  queue();
  return () => {
    if (animation !== undefined) cancelAnimationFrame(animation);
    mutate.disconnect();
    resize.disconnect();
    win.removeEventListener("resize", queue);
    win.removeEventListener("scroll", queue, true);
    layer.remove();
  };
}
