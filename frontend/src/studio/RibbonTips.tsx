import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";

type Tip = { anchor: HTMLElement; label: string; detail?: string; shortcut?: string };
const targetOf = (node: EventTarget | null) => node instanceof Element ? node.closest<HTMLElement>("[data-ribbon-tip]") : null;

export function RibbonTips({ root, reset }: { root: RefObject<HTMLDivElement | null>; reset: string }) {
  const [tip, setTip] = useState<Tip>();
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let timer: number | undefined;
    let open = false;
    const clear = () => window.clearTimeout(timer);
    const hide = () => { clear(); open = false; setTip(undefined); };
    const later = () => { clear(); timer = window.setTimeout(hide, 150); };
    const show = (anchor: HTMLElement, delay: number) => {
      clear();
      timer = window.setTimeout(() => {
        if (!anchor.isConnected || !element.contains(anchor) || !anchor.getClientRects().length) return;
        const { ribbonTip: label, ribbonDetail: detail, ribbonShortcut: shortcut } = anchor.dataset;
        if (label) { open = true; setTip({ anchor, label, detail, shortcut }); }
      }, delay);
    };
    const over = (e: PointerEvent) => {
      const anchor = targetOf(e.target);
      if (anchor && anchor !== targetOf(e.relatedTarget) && e.pointerType !== "touch") show(anchor, 350);
    };
    const out = (e: PointerEvent) => {
      const anchor = targetOf(e.target);
      if (anchor && anchor !== targetOf(e.relatedTarget) && !(e.relatedTarget instanceof Node && card.current?.contains(e.relatedTarget))) later();
    };
    const focus = (e: FocusEvent) => {
      const anchor = targetOf(e.target);
      if (anchor?.matches(":focus-visible")) show(anchor, 180);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (open) { e.preventDefault(); e.stopPropagation(); }
      hide();
    };
    const cardOver = (e: PointerEvent) => { if (e.target instanceof Node && card.current?.contains(e.target)) clear(); };
    const cardOut = (e: PointerEvent) => {
      if (e.target instanceof Node && card.current?.contains(e.target) && !(e.relatedTarget instanceof Node && card.current.contains(e.relatedTarget))) later();
    };
    hide();
    element.addEventListener("pointerover", over);
    element.addEventListener("pointerout", out);
    element.addEventListener("focusin", focus);
    element.addEventListener("focusout", hide);
    document.addEventListener("pointerover", cardOver);
    document.addEventListener("pointerout", cardOut);
    window.addEventListener("keydown", escape, true);
    window.addEventListener("pointerdown", hide, true);
    window.addEventListener("resize", hide);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      clear();
      element.removeEventListener("pointerover", over);
      element.removeEventListener("pointerout", out);
      element.removeEventListener("focusin", focus);
      element.removeEventListener("focusout", hide);
      document.removeEventListener("pointerover", cardOver);
      document.removeEventListener("pointerout", cardOut);
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("pointerdown", hide, true);
      window.removeEventListener("resize", hide);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("blur", hide);
    };
  }, [root, reset]);

  useLayoutEffect(() => {
    if (!tip || !card.current) return;
    const a = tip.anchor.getBoundingClientRect(), c = card.current;
    const edge = 8, width = c.offsetWidth, height = c.offsetHeight;
    const left = Math.max(edge, Math.min(a.left, window.innerWidth - width - edge));
    const top = a.bottom + 6 + height <= window.innerHeight - edge ? a.bottom + 6 : Math.max(edge, a.top - height - 6);
    c.style.left = `${left}px`;
    c.style.top = `${top}px`;
  }, [tip]);

  return tip ? createPortal(
    <div className="ribbon-tip" role="tooltip" ref={card}>
      <div><strong>{tip.label}</strong>{tip.shortcut && <kbd>{tip.shortcut}</kbd>}</div>
      {tip.detail && <p>{tip.detail}</p>}
    </div>,
    tip.anchor.closest("dialog[open]") ?? document.body,
  ) : null;
}
