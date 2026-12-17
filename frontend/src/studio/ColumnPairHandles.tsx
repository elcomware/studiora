import { useLayoutEffect, useRef, useState, type MutableRefObject } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { dragColumnPair, measurePair, planColumnPair, stepColumnPair, type PairFrame, type PairPlan } from "./columnPairResize";
import { columnSelectionAt } from "./columnSelection";
import type { Doc } from "./doc";
import "./column-pair-handles.css";

type Joint = { plan: PairPlan; frame: PairFrame; elements: [HTMLElement, HTMLElement]; y: number };
type Gesture = {
  joint: Joint;
  handle: HTMLDivElement;
  id: number;
  x: number;
  value: number;
  guideLines?: readonly number[];
  restore: () => void;
};

const basis = "--basis";

function retainBasis(elements: Joint["elements"]): () => void {
  const old = elements.map(node => ({
    node, value: node.style.getPropertyValue(basis), priority: node.style.getPropertyPriority(basis),
    inline: node.hasAttribute("style"),
  }));
  return () => {
    for (const { node, value, priority, inline } of old) {
      if (value) node.style.setProperty(basis, value, priority);
      else node.style.removeProperty(basis);
      if (!inline && !node.style.length) node.removeAttribute("style");
    }
  };
}

export function ColumnPairHandles({ doc, design, rowPath, selection, scale, refresh, fresh, commit, guideLines }: {
  doc: Document;
  design: Doc;
  rowPath: string;
  selection: string;
  scale: number;
  guideLines?: readonly number[];
  refresh: MutableRefObject<(() => void) | undefined>;
  fresh: () => boolean;
  commit: (plan: PairPlan, width: number) => void;
}) {
  const { caption, number, text } = useText();
  const [joints, setJoints] = useState<Joint[]>([]);
  const [preview, setPreview] = useState<{ boundary: number; first: number }>();
  const gesture = useRef<Gesture>();
  const current = useRef({ fresh, commit });
  current.current = { fresh, commit };

  const finish = (apply: boolean) => {
    const drag = gesture.current;
    if (!drag) return;
    gesture.current = undefined;
    drag.restore();
    if (drag.handle.hasPointerCapture(drag.id)) drag.handle.releasePointerCapture(drag.id);
    setPreview(undefined);
    refresh.current?.();
    if (apply && drag.value !== drag.joint.plan.first && current.current.fresh())
      current.current.commit(drag.joint.plan, drag.value);
  };

  useLayoutEffect(() => {
    const view = doc.defaultView;
    if (!view) return;
    let row: HTMLElement | null = null;
    let observed: HTMLElement[] = [];
    let raf = 0;
    const resize = new ResizeObserver(queue);
    const attributes = new MutationObserver(queue);
    const selected = columnSelectionAt(design, selection);
    const selectedIndex = selected ? Number(selected.slice(selected.lastIndexOf("/") + 1)) : -1;

    function scan() {
      raf = 0;
      const nextRow = current.current.fresh() ? doc.querySelector<HTMLElement>(`[data-studiora="${CSS.escape(rowPath)}"]`) : null;
      const children = nextRow ? [...nextRow.querySelectorAll<HTMLElement>(":scope > .column[data-studiora]")] : [];
      if (nextRow !== row || children.length !== observed.length || children.some((node, i) => node !== observed[i])) {
        if (gesture.current) finish(false);
        resize.disconnect();
        attributes.disconnect();
        row = nextRow;
        observed = children;
        if (row) {
          resize.observe(row);
          for (const child of observed) resize.observe(child);
          attributes.observe(row, { attributes: true, attributeFilter: ["dir", "class", "style"] });
          attributes.observe(doc.documentElement, { attributes: true, attributeFilter: ["dir"] });
        }
      }

      const next: Joint[] = [];
      if (row && view) {
        const { flexDirection, direction } = view.getComputedStyle(row);
        const { clientWidth, clientHeight } = doc.documentElement;
        if (flexDirection === "row") {
          for (let i = 0; i < observed.length - 1; i++) {
            if (selectedIndex >= 0 && selectedIndex !== i && selectedIndex !== i + 1) continue;
            const a = observed[i], b = observed[i + 1];
            if (a.dataset.studiora !== `${rowPath}/${i}` || b.dataset.studiora !== `${rowPath}/${i + 1}`) continue;
            const plan = planColumnPair(design, rowPath, i);
            if (!plan) continue;
            // Keep the pointer's original conversion for the whole drag.
            // Track live separator coordinates for the editor overlay only.
            const frame = measurePair(plan, a.getBoundingClientRect(), b.getBoundingClientRect(),
              direction === "rtl" ? "rtl" : "ltr", scale);
            if (!frame || frame.boundary * scale < 14 || (clientWidth - frame.boundary) * scale < 14) continue;
            const top = Math.max(0, frame.top), bottom = Math.min(clientHeight, frame.bottom);
            if (bottom - top < 12) continue;
            const y = Math.max(15, Math.min(clientHeight * scale - 15, (top + Math.min(16, (bottom - top) / 4)) * scale));
            next.push({ plan, frame, elements: [a, b], y });
          }
        }
      }
      const drag = gesture.current;
      if (drag && !next.some(joint => joint.plan.boundary === drag.joint.plan.boundary &&
          joint.frame.direction === drag.joint.frame.direction)) finish(false);
      setJoints(next);
    }
    function queue() {
      if (!raf) raf = requestAnimationFrame(scan);
    }
    const cancelOnWindowChange = () => { finish(false); queue(); };
    refresh.current = queue;
    view.addEventListener("scroll", queue, { passive: true });
    view.addEventListener("resize", cancelOnWindowChange);
    window.addEventListener("blur", cancelOnWindowChange);
    queue();
    return () => {
      refresh.current = undefined;
      finish(false);
      if (raf) cancelAnimationFrame(raf);
      resize.disconnect();
      attributes.disconnect();
      view.removeEventListener("scroll", queue);
      view.removeEventListener("resize", cancelOnWindowChange);
      window.removeEventListener("blur", cancelOnWindowChange);
    };
  }, [doc, design, rowPath, selection, scale, refresh]);

  return joints.map(joint => {
    const { plan, frame, elements, y } = joint;
    const first = preview?.boundary === plan.boundary ? preview.first : plan.first;
    const shares = [first, plan.total - first].map(value => `${number.format(value / 1000)}%`);
    const label = caption("Resize adjacent columns");
    return <div key={plan.boundary} role="separator" tabIndex={0} aria-label={label}
      aria-orientation="vertical" aria-valuemin={frame.minimum / 1000} aria-valuemax={frame.maximum / 1000}
      aria-valuenow={first / 1000}
      aria-valuetext={shares.map((value, i) => `${text("columnRemove.numbered", { number: number.format(plan.boundary + i + 1) })}: ${value}`).join(", ")}
      className="column-pair-handle" data-column-resize={plan.boundary} data-resizing={preview?.boundary === plan.boundary || undefined}
      style={{ left: frame.boundary * scale, top: y }}
      onPointerDown={event => {
        if (event.button !== 0 || gesture.current || !current.current.fresh()) return;
        event.preventDefault();
        const handle = event.currentTarget;
        handle.focus({ preventScroll: true });
        handle.setPointerCapture(event.pointerId);
        gesture.current = { joint, handle, id: event.pointerId, x: event.clientX, value: plan.first, guideLines, restore: retainBasis(elements) };
      }}
      onPointerMove={event => {
        const drag = gesture.current;
        if (!drag || drag.id !== event.pointerId) return;
        if (!current.current.fresh()) { finish(false); return; }
        const value = dragColumnPair(drag.joint.plan, drag.joint.frame, event.clientX - drag.x, event.altKey, drag.guideLines);
        if (drag.value === value) return;
        drag.value = value;
        drag.joint.elements[0].style.setProperty(basis, `${value / 1000}%`);
        drag.joint.elements[1].style.setProperty(basis, `${(drag.joint.plan.total - value) / 1000}%`);
        setPreview({ boundary: drag.joint.plan.boundary, first: value });
        refresh.current?.();
      }}
      onPointerUp={event => { if (gesture.current?.id === event.pointerId) finish(true); }}
      onPointerCancel={event => { if (gesture.current?.id === event.pointerId) finish(false); }}
      onLostPointerCapture={event => { if (gesture.current?.id === event.pointerId) finish(false); }}
      onKeyDown={event => {
        if (event.key === "Escape" && gesture.current) {
          event.preventDefault();
          event.stopPropagation();
          finish(false);
          return;
        }
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat && !gesture.current && current.current.fresh()) {
          const next = stepColumnPair(plan, frame, plan.first, event.key, event.shiftKey);
          if (next !== plan.first) current.current.commit(plan, next);
        }
      }}>
      <span className="column-pair-value" aria-hidden="true">{shares.join(" / ")}</span>
    </div>;
  });
}
