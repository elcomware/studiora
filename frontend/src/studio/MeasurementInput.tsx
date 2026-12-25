import { useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { acceptsMeasurement, normalizeMeasurement, stepMeasurement, type MeasurementKind } from "./measurements";

const refusals = {
  length: "style.refusedLength", box: "style.refusedLength", fontSize: "style.refusedLength", number: "style.refusedNumber",
  angle: "style.refusedAngle", turn: "style.refusedTurn", integer: "style.refusedInteger",
} as const;

export function MeasurementInput(props: {
  id: string;
  label: string;
  kind: MeasurementKind;
  value: string;
  fallback?: string;
  place?: string;
  list?: string;
  allowNegative?: boolean;
  resolve?: (value: string) => string;
  onChange: (value: string) => void;
}) {
  const { text } = useText();
  const [draft, setDraft] = useState<string | null>(null);
  const typed = draft === null ? props.value : normalizeMeasurement(draft, props.kind);
  const refused = !acceptsMeasurement(typed, props.kind);
  function commit(next: string) {
    setDraft(null);
    props.onChange(next);
  }
  const minus = stepMeasurement(props.value, -1, props);
  const plus = stepMeasurement(props.value, 1, props);
  const decrease = text("style.decrease", { label: props.label });
  const increase = text("style.increase", { label: props.label });
  return (<>
    <div className="measurement-input" role="group" aria-label={props.label}>
      <button type="button" disabled={minus === null || minus === props.value} aria-label={decrease} title={decrease}
        onClick={() => minus !== null && commit(minus)}>−</button>
      <input
        id={props.id} type="text" list={props.list} placeholder={props.place}
        aria-invalid={refused || undefined} aria-describedby={refused ? `${props.id}-refused` : undefined}
        value={draft !== null && (refused || typed === props.value) ? draft : props.value}
        onChange={(event) => {
          const raw = event.target.value;
          setDraft(raw);
          const next = normalizeMeasurement(raw, props.kind);
          if (acceptsMeasurement(next, props.kind)) props.onChange(next);
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (!["ArrowUp", "ArrowDown"].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          // Native autocomplete owns Arrow keys when a suggestion list is available.
          if (props.list) return;
          event.preventDefault();
          const next = event.key === "ArrowUp" ? plus : minus;
          if (next !== null && next !== props.value) commit(next);
        }}
      />
      <button type="button" disabled={plus === null || plus === props.value} aria-label={increase} title={increase}
        onClick={() => plus !== null && commit(plus)}>+</button>
    </div>
    {refused && <small id={`${props.id}-refused`} className="measurement-refused" role="status">{text(refusals[props.kind])}</small>}
  </>);
}
