import { useLayoutEffect, useRef, useState, type MutableRefObject } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import type { SectionGap } from "./sectionGap";

export function SectionGapAction({ frameDoc, gap, path, scale, fresh, queueMeasure, onOpen }: {
  frameDoc: Document; gap: SectionGap; path: string; scale: number; fresh: () => boolean;
  queueMeasure: MutableRefObject<(() => void) | undefined>;
  onOpen: () => void;
}) {
  const { locale } = useText();
  const label = locale === "fr" ? "Ajouter une section entre ces sections" : "Add section between these sections";
  const [point, setPoint] = useState<{ x: number; y: number }>();
  const latest = useRef(fresh);
  latest.current = fresh;
  useLayoutEffect(() => {
    const win = frameDoc.defaultView;
    if (!win) return;
    let scheduled = 0;
    function scan() {
      scheduled = 0;
      const box = (p: string) => frameDoc.querySelector(`[data-studiora="${CSS.escape(p)}"]`)?.getBoundingClientRect();
      const first = latest.current() ? box(path) : undefined;
      const second = first && box(`page:${gap.pageId}/${gap.index}`);
      if (!first || !second || !first.height || !second.height || first.bottom > second.top + 2) {
        setPoint(undefined);
        return;
      }
      const y = (first.bottom + second.top) / 2 * scale;
      const left = Math.max(0, first.left, second.left);
      const right = Math.min(frameDoc.documentElement.clientWidth, first.right, second.right);
      const x = (left + right) / 2 * scale;
      setPoint((right - left) * scale >= 28 && y >= 14 && y <= frameDoc.documentElement.clientHeight * scale - 14
        ? { x, y } : undefined);
    }
    function queue() { if (!scheduled) scheduled = requestAnimationFrame(scan); }
    queueMeasure.current = queue;
    const observer = new ResizeObserver(queue);
    observer.observe(frameDoc.documentElement);
    win.addEventListener("scroll", queue, { passive: true });
    win.addEventListener("resize", queue);
    scan();
    return () => {
      if (scheduled) cancelAnimationFrame(scheduled);
      observer.disconnect();
      win.removeEventListener("scroll", queue);
      win.removeEventListener("resize", queue);
      queueMeasure.current = undefined;
    };
  }, [frameDoc, gap.index, gap.pageId, path, queueMeasure, scale]);
  return point ? <button className="canvas-column-edge" type="button" aria-haspopup="dialog"
    aria-label={label} title={label} style={{ left: point.x, top: point.y }}
    onClick={() => { if (fresh()) onOpen(); }}>
    <Icon name="new" size={16} />
  </button> : null;
}
