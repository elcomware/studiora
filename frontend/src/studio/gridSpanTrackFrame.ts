import { spanAtGesture } from "./gridSpanPointer";
import type { GridSize } from "./gridShape";

type Frame = { left: number; top: number; width: number; height: number; scale: number; direction: "ltr" | "rtl";
  columns: number[]; rows: number[]; columnGap: number; rowGap: number };
const extent = (tracks: number[], gap: number) => tracks.length ? tracks.reduce((a,b)=>a+b,0)+(tracks.length-1)*gap : 0;
const pixels = (value: string): number | null => value==="normal" ? 0 : /^\d+(?:\.\d+)?px$/.test(value) ? Number.parseFloat(value) : null;
const tracks = (value: string): number[] => /^\d+(?:\.\d+)?px(?: \d+(?:\.\d+)?px)*$/.test(value) ?
  value.split(" ").map(Number.parseFloat) : [];

export function rectForSpan(frame: Frame, size: GridSize, anchor: number, span: GridSize) {
  const x=anchor%size.columns,y=Math.floor(anchor/size.columns);
  const offsetX=extent(frame.columns.slice(0,x), frame.columnGap)+(x ? frame.columnGap : 0);
  const offsetY=extent(frame.rows.slice(0,y), frame.rowGap)+(y ? frame.rowGap : 0);
  const width=extent(frame.columns.slice(x,x+span.columns),frame.columnGap);
  const height=extent(frame.rows.slice(y,y+span.rows),frame.rowGap);
  const left=frame.left+(frame.direction==="rtl" ? frame.width-offsetX-width : offsetX);
  return {left:left*frame.scale,top:(frame.top+offsetY)*frame.scale,width:width*frame.scale,height:height*frame.scale};
}

export function readsForPointer(grid: Element, cell: Element, size: GridSize, anchor: number, span: GridSize, scale: number): Frame | null {
  const view=grid.ownerDocument.defaultView;
  if (!view || view.innerWidth<1024 || !grid.getClientRects().length || !cell.getClientRects().length) return null;
  const style=view.getComputedStyle(grid);
  if (style.display!=="grid" || style.writingMode!=="horizontal-tb" || style.transform!=="none") return null;
  const box=grid.getBoundingClientRect(), px=(s:string)=>pixels(s) ?? 0;
  const insetX=px(style.borderLeftWidth)+px(style.paddingLeft), insetY=px(style.borderTopWidth)+px(style.paddingTop);
  const columnGap=pixels(style.columnGap), rowGap=pixels(style.rowGap);
  if (columnGap===null || rowGap===null) return null;
  const frame : Frame = { scale, columnGap,rowGap, direction:style.direction==="rtl"?"rtl":"ltr",
    left:box.left+insetX,top:box.top+insetY,width:box.width-insetX-px(style.paddingRight)-px(style.borderRightWidth),
    height:box.height-insetY-px(style.paddingBottom)-px(style.borderBottomWidth),
    columns:tracks(style.gridTemplateColumns),rows:tracks(style.gridTemplateRows) };
  if (!spanAtGesture(frame,size,anchor,span,{x:0,y:0})) return null;
  // The math must agree with the measured anchor, not just contain the same
  // total width. Padded/custom position or alignment overrides can diverge.
  const measured=cell.getBoundingClientRect(), predicted=rectForSpan(frame,size,anchor,span);
  for(const key of ["left","top","width","height"] as const) {
    if(Math.abs(predicted[key]/scale-measured[key])>2)return null;
  }
  return frame;
}
