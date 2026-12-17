import { useEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { getNode, parentOf, parsePath, type Doc } from "./doc";
import { readsForPointer, rectForSpan } from "./gridSpanTrackFrame";
import { planGridSpanEdit, type GridSpanRequest } from "./gridSpanEdit";
import { spanAtGesture } from "./gridSpanPointer";
import { gridSizeOf, type GridSize } from "./gridShape";
import "./grid-span-handle.css";

type Geometry = NonNullable<ReturnType<typeof readsForPointer>>;
type Placement = { request: GridSpanRequest; size: GridSize; frame: Geometry; current: GridSize };
type Drag = { placement: Placement; pointer: number; grip: HTMLElement; x: number; y: number; scrollX: number; scrollY: number;
  proposed?: GridSize; travelled: boolean };

export default function GridSpanHandle({ doc, design, selected, scale, fresh, onOpen }: {
  doc: Document; design: Doc; selected: string; scale: number; fresh: () => boolean; onOpen: (request: GridSpanRequest) => void;
}) {
  const { text } = useText();
  const [placement, setPlacement] = useState<Placement>();
  const [preview, setPreview] = useState<GridSize>();
  const drag = useRef<Drag>();
  const live = useRef({ fresh, onOpen });
  live.current = { fresh, onOpen };
  const still = (active: Drag) => live.current.fresh() && active.scrollX === doc.defaultView?.scrollX && active.scrollY === doc.defaultView?.scrollY;

  function clear(): Drag | undefined {
    const active = drag.current;
    drag.current = undefined;
    if (active?.grip.hasPointerCapture(active.pointer)) active.grip.releasePointerCapture(active.pointer);
    setPreview(undefined);
    return active;
  }

  useEffect(() => {
    const view = doc.defaultView, path = parentOf(selected), grid = getNode(design, path), cell = getNode(design, selected);
    const size = gridSizeOf(grid);
    const indexes = parsePath(selected)?.indexes;
    const anchor = indexes?.[indexes.length - 1] ?? -1;
    if (!view || !size || !grid || cell?.props?.gridCell !== "true" || anchor < 0) {
      setPlacement(undefined);
      return;
    }
    const request = { path, grid, anchor };
    const current = { columns: Number(cell.props.gridColumnSpan || 1), rows: Number(cell.props.gridRowSpan || 1) };
    let frameID = 0;
    const sizeObserver = new ResizeObserver(cancelAndQueue);
    const changes = new MutationObserver(cancelAndQueue);
    let watch: Element | null = null, watchCell: Element | null = null;
    function scan() {
      frameID = 0;
      const node = doc.querySelector(`[data-studiora-grid][data-studiora="${CSS.escape(path)}"]`);
      const target = node?.querySelector(`:scope > [data-grid-cell][data-studiora="${CSS.escape(selected)}"]`) ?? null;
      if (node !== watch || watchCell !== target) {
        clear();
        sizeObserver.disconnect();
        watch = node;
        watchCell = target;
        if (node) sizeObserver.observe(node);
        if (target) sizeObserver.observe(target);
      }
      const measured = node && target && live.current.fresh() && readsForPointer(node, target, size!, anchor, current, scale);
      setPlacement(measured ? { request, current, frame: measured, size: size! } : undefined);
    }
    function cancelAndQueue() {
      if (drag.current) clear();
      if (!frameID) frameID = requestAnimationFrame(scan);
    }
    changes.observe(doc.body, {childList:true, subtree:true});
    changes.observe(doc.documentElement, {attributes:true, attributeFilter:["dir"]});
    view.addEventListener("scroll",cancelAndQueue,true);
    view.addEventListener("resize",cancelAndQueue);
    window.addEventListener("blur",cancelAndQueue);
    window.addEventListener("scroll",cancelAndQueue,true);
    cancelAndQueue();
    return () => {
      clear();
      if(frameID) cancelAnimationFrame(frameID);
      sizeObserver.disconnect(); changes.disconnect();
      view.removeEventListener("scroll",cancelAndQueue,true);
      view.removeEventListener("resize",cancelAndQueue);
      window.removeEventListener("blur",cancelAndQueue);
      window.removeEventListener("scroll",cancelAndQueue,true);
    };
  }, [doc, design, selected, scale]);

  if (!placement || selected !== `${placement.request.path}/${placement.request.anchor}`) return null;
  const { frame, size, request, current } = placement;
  const origin = rectForSpan(frame, size, request.anchor, current);
  const box = preview && rectForSpan(frame, size, request.anchor, preview);
  const x = frame.direction === "rtl" ? origin.left : origin.left + origin.width;
  const y = origin.top + origin.height;
  if (x < 12 || x > doc.documentElement.clientWidth * scale - 12 ||
      y < 12 || y > doc.documentElement.clientHeight * scale - 12) return null;
  return <>
    {box && preview && <span aria-hidden="true" data-grid-span-preview={`${preview.columns}x${preview.rows}`} style={box} />}
    <button type="button" aria-haspopup="dialog" aria-label={text("containers.gridSpanOpen")} title={text("containers.gridSpanOpen")}
      data-grid-span-handle="" data-grid-span-dir={frame.direction} style={{left:x,top:y}}
      onPointerDown={event => {
        if (event.button !== 0 || !live.current.fresh()) return;
        event.preventDefault();
        event.currentTarget.focus({preventScroll:true});
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { placement, pointer:event.pointerId, grip:event.currentTarget, x:event.clientX, y:event.clientY, travelled:false,
          scrollX:doc.defaultView?.scrollX ?? 0, scrollY:doc.defaultView?.scrollY ?? 0 };
      }}
      onPointerMove={event => {
        const active=drag.current;
        if (!active || active.pointer!==event.pointerId) return;
        if (!still(active)) { clear(); return; }
        const delta={x:event.clientX-active.x,y:event.clientY-active.y};
        if (!active.travelled && Math.hypot(delta.x,delta.y)<4) return;
        active.travelled=true;
        const frozen=active.placement;
        const goal=spanAtGesture(frozen.frame,frozen.size,frozen.request.anchor,frozen.current,delta);
        active.proposed=goal && planGridSpanEdit(frozen.request.grid,frozen.request.anchor,goal).ok ? goal : undefined;
        setPreview(active.proposed);
      }}
      onPointerUp={event => {
        if (drag.current?.pointer!==event.pointerId) return;
        const active=clear();
        if (!active || !still(active)) return;
        if (active.proposed || !active.travelled) live.current.onOpen({...active.placement.request, initial:active.proposed});
      }}
      onLostPointerCapture={event => {if (drag.current?.pointer===event.pointerId) clear();}}
      onPointerCancel={event => {if (drag.current?.pointer===event.pointerId) clear();}}
      onKeyDown={event => {if (event.key==="Escape" && drag.current) {event.preventDefault(); event.stopPropagation(); clear();}}}
      onClick={event => {if (event.detail===0 && live.current.fresh()) live.current.onOpen(request);}}
    />
  </>;
}
