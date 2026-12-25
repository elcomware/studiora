import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import { ToolDialog } from "./ToolDialog";

const samples = [
  { label: "studio.device.mobile", widths: [320, 360, 390, 414, 480] },
  { label: "studio.device.tablet", widths: [600, 768, 820, 834, 960] },
  { label: "studio.device.desktop", widths: [1024, 1280, 1440] },
] as const;
const values = samples.flatMap(group => [...group.widths]) as number[];
const min = 240, max = 2560;

function CanvasWidthDialog({ initial, onClose, onApply }: {
  initial: number;
  onClose: () => void;
  onApply: (width: number) => void;
}) {
  const { locale, number, text } = useText();
  const fr = locale === "fr";
  const id = useId();
  const inputId = id + "-width";
  const helpId = id + "-range";
  const [draft, setDraft] = useState(String(initial));
  const width = Number(draft);
  const valid = Number.isInteger(width) && width >= min && width <= max;
  const labels = fr
    ? { width: "Largeur (px)", sample: "Largeur prédéfinie", custom: "Personnalisée", apply: "Prévisualiser la largeur" }
    : { width: "Width (px)", sample: "Sample width", custom: "Custom", apply: "Preview width" };

  return (
    <ToolDialog size="compact" title={text("studio.canvasWidth")} focusId={inputId} onClose={onClose}
      hint={fr ? "Seul l’aperçu dans l’éditeur change." : "Only the editor preview changes."}
      actions={<>
        <button type="button" onClick={onClose}>{text("common.cancel")}</button>
        <button className="primary" type="submit" form={id} disabled={!valid}>{labels.apply}</button>
      </>}>
      <form id={id} onSubmit={event => { event.preventDefault(); if (valid) onApply(width); }}>
        <label className="field compact">
          {labels.sample}
          <select value={values.includes(width) ? String(width) : ""} onChange={event => setDraft(event.target.value)}>
            <option value="" disabled>{labels.custom}</option>
            {samples.map(group => <optgroup key={group.label} label={text(group.label)}>
              {group.widths.map(value => <option key={value} value={value}>{number.format(value)} px</option>)}
            </optgroup>)}
          </select>
        </label>
        <label className="field compact">
          {labels.width}
          <input id={inputId} type="number" min={min} max={max} step={1} required
            aria-describedby={helpId} aria-invalid={!valid || undefined} value={draft}
            onChange={event => setDraft(event.target.value)} />
        </label>
        <small id={helpId}>{fr ? "Choisissez un entier de 240 à 2 560 px." : "Enter a whole number from 240 to 2,560 px."}</small>
      </form>
    </ToolDialog>
  );
}

export default function CanvasWidthControl({ width, disabled, onChange }: {
  width: number;
  disabled: boolean;
  onChange: (width: number) => void;
}) {
  const { number, text } = useText();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const size = text("studio.width", { width: number.format(width) });
  return <>
    <button className="canvas-size" type="button" aria-haspopup="dialog" aria-label={`${size}, ${text("studio.canvasWidth")}`}
      disabled={disabled} onClick={() => setOpen(true)} title={text("studio.canvasWidth")}>
      {number.format(width)} px <Icon name="forward" size={11} />
    </button>
    {open && <CanvasWidthDialog initial={width} onClose={close} onApply={next => { onChange(next); close(); }} />}
  </>;
}
