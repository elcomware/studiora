import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";

export const listMarkerOptions = [
  ["", "list.marker.default"],
  ["disc", "list.marker.disc"],
  ["circle", "list.marker.circle"],
  ["square", "list.marker.square"],
  ["arrow", "list.marker.arrow"],
  ["check", "list.marker.check"],
  ["star", "list.marker.star"],
  ["diamond", "list.marker.diamond"],
] as const;

export function ListMarkerField({ value, ordered, onChange }: {
  value: string; ordered: boolean; onChange: (value: string) => void;
}) {
  const id = useId();
  const { text } = useText();
  return (
    <div className="field compact">
      <label htmlFor={id}>{text("list.marker.style")}</label>
      <select id={id} value={value} disabled={ordered} aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.currentTarget.value)}>
        {listMarkerOptions.map(([value, label]) => <option key={value} value={value}>{text(label)}</option>)}
      </select>
      <small className="muted" id={`${id}-hint`}>
        {text(ordered ? "list.marker.numberedHint" : "list.marker.applies")}
      </small>
    </div>
  );
}
