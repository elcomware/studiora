import { useLayoutEffect, type RefObject } from "react";

/** Keep a single sequential entry while preserving every button's action. */
export function useRovingButtons(
  root: RefObject<HTMLElement>,
  selector: string,
  axis: "horizontal" | "vertical",
  scope = "",
) {
  useLayoutEffect(() => {
    const host = root.current;
    if (!host) return;
    let active: HTMLButtonElement | undefined;
    const collect = () => [...host.querySelectorAll<HTMLButtonElement>(selector)]
      .filter(button => !button.disabled && button.getClientRects().length && !button.closest("[hidden], [inert]"));
    const setEntry = (buttons: HTMLButtonElement[], entry?: HTMLButtonElement) => {
      active = entry;
      for (const button of buttons) {
        const tabIndex = button === entry ? 0 : -1;
        if (button.tabIndex !== tabIndex) button.tabIndex = tabIndex;
      }
    };
    const update = () => {
      const buttons = collect();
      const focused = buttons.find(button => button === host.ownerDocument.activeElement);
      const remembered = buttons.find(button => button === active);
      setEntry(buttons, focused ?? remembered ?? buttons.find(button => button.hasAttribute("aria-current")) ?? buttons[0]);
    };
    const onFocus = (event: FocusEvent) => {
      const buttons = collect();
      const focused = buttons.find(button => button === event.target);
      if (focused) setEntry(buttons, focused);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const buttons = collect();
      const at = buttons.findIndex(button => button === event.target);
      if (at < 0) return; // Search fields, disclosures and popups keep their keys.
      const rtl = axis === "horizontal" && getComputedStyle(host).direction === "rtl";
      const previous = axis === "vertical" ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
      const following = axis === "vertical" ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
        event.key === previous ? (at - 1 + buttons.length) % buttons.length :
        event.key === following ? (at + 1) % buttons.length : -1;
      if (next < 0) return;
      event.preventDefault();
      setEntry(buttons, buttons[next]);
      buttons[next].focus();
    };
    const observer = new MutationObserver(update);
    observer.observe(host, { subtree: true, childList: true, attributes: true,
      attributeFilter: ["disabled", "hidden", "inert", "aria-current"] });
    host.addEventListener("focusin", onFocus);
    host.addEventListener("keydown", onKey);
    update();
    return () => {
      observer.disconnect();
      host.removeEventListener("focusin", onFocus);
      host.removeEventListener("keydown", onKey);
    };
  }, [root, selector, axis, scope]);
}
