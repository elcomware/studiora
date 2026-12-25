import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";

type Tip = { anchor: HTMLElement; label: string; detail?: string; status?: string; note?: string; shortcut?: string };
const targetOf = (node: EventTarget | null) => node instanceof Element ? node.closest<HTMLElement>("[data-ribbon-tip]") : null;

export function RibbonTips({ root, reset }: { root: RefObject<HTMLDivElement | null>; reset: string }) {
  const [tip, setTip] = useState<Tip>();
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let timer: number | undefined;
    let focused: HTMLElement | null = null;
    let hovered: HTMLElement | null = null;
    let open: HTMLElement | null = null;
    let overCard = false;
    const clear = () => window.clearTimeout(timer);
    const hide = () => { clear(); open = null; overCard = false; setTip(undefined); };
    const dismiss = () => { focused = null; hovered = null; hide(); };
    const inCard = (node: EventTarget | null) => node instanceof Node && !!card.current?.contains(node);
    const refresh = (preferred?: HTMLElement) => {
      clear();
      // Moving the pointer off a still-focused command must not dismiss its help.
      const stillActive = open && (open === focused || open === hovered || overCard);
      const anchor = preferred ?? (stillActive ? open : hovered ?? focused);
      if (!anchor) { timer = window.setTimeout(hide, 150); return; }
      if (anchor === open) return;
      timer = window.setTimeout(() => {
        if (!anchor.isConnected || !element.contains(anchor) || !anchor.getClientRects().length) { hide(); return; }
        const { ribbonTip: label, ribbonDetail: detail, ribbonStatus: status, ribbonNote: note, ribbonShortcut: shortcut } = anchor.dataset;
        if (!label) { hide(); return; }
        open = anchor;
        setTip({ anchor, label, detail, status, note, shortcut });
      }, anchor === hovered ? 350 : 180);
    };
    const over = (e: PointerEvent) => {
      const anchor = targetOf(e.target);
      if (!anchor || anchor === targetOf(e.relatedTarget) || e.pointerType === "touch") return;
      hovered = anchor;
      refresh(anchor);
    };
    const out = (e: PointerEvent) => {
      const anchor = targetOf(e.target);
      if (!anchor || hovered !== anchor || anchor === targetOf(e.relatedTarget) || e.pointerType === "touch") return;
      hovered = null;
      overCard = inCard(e.relatedTarget);
      refresh();
    };
    const focus = (e: FocusEvent) => {
      const anchor = targetOf(e.target);
      if (anchor?.matches(":focus-visible")) { focused = anchor; refresh(anchor); }
    };
    const blur = (e: FocusEvent) => {
      if (focused && focused === targetOf(e.target) && focused !== targetOf(e.relatedTarget)) {
        focused = null;
        refresh();
      }
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (open) { e.preventDefault(); e.stopPropagation(); }
      dismiss();
    };
    const cardOver = (e: PointerEvent) => {
      if (e.pointerType !== "touch" && inCard(e.target)) { overCard = true; refresh(); }
    };
    const cardOut = (e: PointerEvent) => {
      if (e.pointerType !== "touch" && inCard(e.target) && !inCard(e.relatedTarget)) {
        overCard = false;
        refresh();
      }
    };
    hide();
    element.addEventListener("pointerover", over);
    element.addEventListener("pointerout", out);
    element.addEventListener("focusin", focus);
    element.addEventListener("focusout", blur);
    document.addEventListener("pointerover", cardOver);
    document.addEventListener("pointerout", cardOut);
    window.addEventListener("keydown", escape, true);
    window.addEventListener("pointerdown", dismiss, true);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("blur", dismiss);
    return () => {
      clear();
      element.removeEventListener("pointerover", over);
      element.removeEventListener("pointerout", out);
      element.removeEventListener("focusin", focus);
      element.removeEventListener("focusout", blur);
      document.removeEventListener("pointerover", cardOver);
      document.removeEventListener("pointerout", cardOut);
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("pointerdown", dismiss, true);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("blur", dismiss);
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
      {tip.status && <p className="ribbon-tip-note"><b>{tip.status}</b>{tip.note}</p>}
    </div>,
    tip.anchor.closest("dialog[open]") ?? document.body,
  ) : null;
}
