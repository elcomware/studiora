import { useLayoutEffect, useRef, useState, type MutableRefObject } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode, Doc } from "./doc";
import { Icon } from "./icons";
import { insertSectionAtGap, sectionGapAfter, type SectionGap } from "./sectionGap";

type Point = { x: number; y: number };
type Edge = Point & { path: string; gap: SectionGap; left: number; right: number };

export default function SectionGapAction({ frameDoc, design, pageId, selected, scale, fresh, queueMeasure, onOpen }: {
  frameDoc: Document; design: Doc; pageId: string; selected: string; scale: number; fresh: () => boolean;
  queueMeasure: MutableRefObject<(() => void) | undefined>;
  onOpen: (path: string, insertAt: (doc: Doc, node: DNode) => { doc: Doc; path: string } | null) => void;
}) {
  const { locale } = useText();
  const label = locale === "fr" ? "Ajouter une section entre ces sections" : "Add section between these sections";
  const [point, setPoint] = useState<Edge>();
  const button = useRef<HTMLButtonElement>(null);
  const held = useRef("");
  const latest = useRef(fresh);
  latest.current = fresh;
  useLayoutEffect(() => {
    const win = frameDoc.defaultView;
    const frame = win?.frameElement;
    const surface = frame?.parentElement;
    if (!win || !frame || !surface) return;
    const root = frameDoc.documentElement;
    const paths = (design.pages?.find(page => page.id === pageId)?.nodes ?? []).slice(0, -1)
      .flatMap((_, i) => {
        const path = `page:${pageId}/${i}`;
        const gap = sectionGapAfter(design, path);
        return gap ? [{ path, gap }] : [];
      });
    let scheduled = 0;
    let edges: Edge[] = [];
    let cursor: Point | undefined;
    function show() {
      const focused = button.current?.ownerDocument.activeElement === button.current;
      const active = (focused || held.current) && edges.find(edge => edge.path === held.current);
      let hovered: Edge | undefined;
      if (!active && cursor) {
        let distance = 14;
        for (const edge of edges) {
          const delta = Math.abs(edge.y - cursor.y);
          if (delta <= distance && cursor.x >= edge.left && cursor.x <= edge.right) {
            distance = delta;
            hovered = edge;
          }
        }
      }
      const next = latest.current() ? active || hovered || edges.find(edge => edge.path === selected) : undefined;
      setPoint(next || undefined);
    }
    function scan() {
      scheduled = 0;
      edges = [];
      if (latest.current()) {
        const box = (p: string) => frameDoc.querySelector(`[data-studiora="${CSS.escape(p)}"]`)?.getBoundingClientRect();
        for (const { path, gap } of paths) {
          const first = box(path), second = box(`page:${pageId}/${gap.index}`);
          if (!first?.height || !second?.height || first.bottom > second.top + 2) continue;
          const y = (first.bottom + second.top) / 2 * scale;
          const left = Math.max(0, first.left, second.left) * scale;
          const right = Math.min(root.clientWidth, first.right, second.right) * scale;
          if (right - left >= 28 && y >= 14 && y <= root.clientHeight * scale - 14)
            edges.push({ path, gap, x: (left + right) / 2, y, left, right });
        }
      }
      show();
    }
    function queue() { if (!scheduled) scheduled = requestAnimationFrame(scan); }
    function move(point: Point) {
      cursor = point;
      if (button.current?.ownerDocument.activeElement !== button.current) held.current = "";
      show();
    }
    function frameMove(event: PointerEvent) {
      if (event.pointerType !== "touch" && !event.buttons) move({ x: event.clientX * scale, y: event.clientY * scale });
    }
    function hostMove(event: PointerEvent) {
      if (event.pointerType === "touch" || event.buttons || button.current?.contains(event.target as Node)) return;
      const bounds = frame!.getBoundingClientRect();
      move({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
    }
    function leave() { cursor = undefined; show(); }
    queueMeasure.current = queue;
    const observer = new ResizeObserver(queue);
    observer.observe(root);
    win.addEventListener("scroll", queue, { passive: true });
    win.addEventListener("resize", queue);
    frameDoc.addEventListener("pointermove", frameMove, { passive: true });
    surface.addEventListener("pointermove", hostMove, { passive: true });
    surface.addEventListener("pointerleave", leave);
    scan();
    return () => {
      if (scheduled) cancelAnimationFrame(scheduled);
      observer.disconnect();
      win.removeEventListener("scroll", queue);
      win.removeEventListener("resize", queue);
      frameDoc.removeEventListener("pointermove", frameMove);
      surface.removeEventListener("pointermove", hostMove);
      surface.removeEventListener("pointerleave", leave);
      queueMeasure.current = undefined;
    };
  }, [frameDoc, design, pageId, selected, queueMeasure, scale]);
  return point ? <button ref={button} className="canvas-column-edge" type="button" aria-haspopup="dialog"
    aria-label={label} title={label} style={{ left: point.x, top: point.y }}
    onFocus={() => { held.current = point.path; }}
    onClick={() => {
      if (!fresh()) return;
      held.current = point.path;
      onOpen(point.path, (latest, node) => insertSectionAtGap(latest, point.gap, node));
    }}>
    <Icon name="new" size={16} />
  </button> : null;
}
