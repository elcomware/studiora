import { useEffect, useMemo, useRef, useState } from "react";

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
type KeyTab = { id: string; label: string };

export function useRibbonKeyTips(tabs: KeyTab[], blocked: boolean, activate: (id: string) => void) {
  const [shown, setShown] = useState(false);
  const assignment = useMemo(() => {
    const used = new Set<string>();
    const result: Record<string, string> = {};
    for (const tab of tabs) {
      const preferred = tab.label.normalize("NFD").replace(/[^a-z]/gi, "").toUpperCase();
      // Components keeps the former Insert/Insertion tab's familiar key.
      const remembered = tab.id === "insert" ? "I" : "";
      const key = [...remembered, ...preferred, ...letters].find(letter => !used.has(letter));
      if (!key) continue;
      used.add(key);
      result[tab.id] = key;
    }
    return result;
  }, [tabs]);
  const latest = useRef({ assignment, blocked, activate, shown });
  latest.current = { assignment, blocked, activate, shown };
  useEffect(() => { if (blocked) setShown(false); }, [blocked]);
  useEffect(() => {
    let bareAlt = false;
    const dialog = () => window.document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]');
    const onDown = (event: KeyboardEvent) => {
      if (event.key === "Alt") {
        if (!event.repeat) bareAlt = !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.isComposing;
        return; // Preserve OS Alt combinations.
      }
      bareAlt = false;
      const state = latest.current;
      if (!state.shown) return;
      if (state.blocked || dialog() || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) {
        setShown(false);
        return;
      }
      const match = Object.entries(state.assignment).find(([, key]) => key === event.key.toUpperCase());
      setShown(false);
      if (!match && event.key !== "Escape") return;
      event.preventDefault();
      if (match) state.activate(match[0]);
    };
    const onUp = (event: KeyboardEvent) => {
      if (event.key !== "Alt" || !bareAlt) return;
      bareAlt = false;
      if (latest.current.blocked || dialog() || event.defaultPrevented) return;
      event.preventDefault();
      setShown(value => !value);
    };
    const hide = () => { bareAlt = false; setShown(false); };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", hide);
    window.addEventListener("pointerdown", hide);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", hide);
      window.removeEventListener("pointerdown", hide);
    };
  }, []);
  return shown ? assignment : {};
}
