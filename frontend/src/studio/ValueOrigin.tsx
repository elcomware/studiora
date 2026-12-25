import { useEffect, useId, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import { devices, styleKey, type Device } from "./styles";

/** Keeps the panel within its section, whichever column its mark is in. */
function place(panel: HTMLElement | null) {
  const section = panel?.closest(".property-section")?.getBoundingClientRect();
  if (!panel || !section) return;
  panel.style.translate = "";
  const box = panel.getBoundingClientRect();
  panel.style.translate = `${Math.max(section.left - box.left, 0) + Math.min(section.right - box.right, 0)}px`;
  panel.scrollIntoView({ block: "nearest" });
}

/** The screen sizes a setting is read from, nearest first. */
export const deviceChain = (device: Device): readonly Device[] =>
  device === "desktop" ? ["desktop", "tablet", ""] : device ? [device, ""] : [""];

/** Marks a setting that is changed here, or that comes from another screen
 * size, and shows where its value comes from. An untouched one has no mark. */
export function ValueOrigin({ label, prop, device, values, name, onReset }: {
  label: string; prop: string; device: Device; values: Record<string, string | undefined>;
  name: (value: string) => string; onReset: (key: string) => void;
}) {
  const { text } = useText();
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const used = deviceChain(device).find((size) => values[styleKey(prop, size)]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  if (used === undefined) return null;
  const here = used === device;
  const sizeName = (size: Device) => text(size ? devices.find((item) => item.id === size)!.message : "style.allScreens");
  const state = here ? text("style.changedHere") : text("style.fromSize", { size: sizeName(used) });
  const reset = (key: string) => { onReset(key); setOpen(false); root.current?.closest(".field")?.querySelector<HTMLElement>("input, select")?.focus(); };
  return <span className="value-origin" ref={root} onKeyDown={(event) => {
    if (!open || event.key !== "Escape") return;
    event.preventDefault(); event.stopPropagation(); setOpen(false); button.current?.focus();
  }}>
    <button ref={button} type="button" className="value-origin-mark" data-here={here || undefined} aria-expanded={open} aria-controls={open ? id : undefined}
      aria-label={`${label}: ${state}`} title={state} onClick={() => setOpen(!open)} />
    {open && <span className="value-origin-panel" id={id} role="group" aria-label={text("style.origin")} ref={place}>
      <strong>{text("style.origin")}</strong>
      {devices.filter((size) => values[styleKey(prop, size.id)]).map((size) => <span key={size.id} className="value-origin-row" data-used={size.id === used || undefined}>
        <Icon name={size.id === "mobile" ? "phone" : size.id === "tablet" ? "tablet" : size.id === "desktop" ? "desktop" : "width"} size={14} />
        <span>{sizeName(size.id)}</span>
        <b>{name(values[styleKey(prop, size.id)]!)}</b>
        <button type="button" onClick={() => reset(styleKey(prop, size.id))} aria-label={`${text("style.reset")}: ${sizeName(size.id)}`} title={text("style.reset")}><Icon name="undo" size={14} /></button>
      </span>)}
      <small className="muted">{text("style.originSite")}</small>
    </span>}
  </span>;
}
