import "./inspector.css";
import { useEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { beginDrag, endDrag } from "./dragEdit";
import { acceptsMeasurement, convertUnit, normalizeMeasurement, stepMeasurement, unitOf, unitsFor, type MeasurementKind } from "./measurements";

const refusals = {
  length: "style.refusedLength", box: "style.refusedLength", fontSize: "style.refusedLength", number: "style.refusedNumber",
  angle: "style.refusedAngle", turn: "style.refusedTurn", integer: "style.refusedInteger",
} as const;

export type SiteSize = { slug: string; name: string; value: string };
const PIXELS_PER_STEP = 4;

/** A number with its unit. It takes typed values, the arrow keys (Shift for ten
 * steps at once) and a sideways drag on its label. */
export function MeasurementInput(props: {
  id: string;
  label: string;
  kind: MeasurementKind;
  value: string;
  fallback?: string;
  place?: string;
  /** Named sizes of the site, offered beside the units. */
  sizes?: readonly SiteSize[];
  allowNegative?: boolean;
  onChange: (value: string) => void;
}) {
  const { text } = useText();
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const typed = draft === null ? props.value : normalizeMeasurement(draft, props.kind);
  const refused = !acceptsMeasurement(typed, props.kind);
  const named = props.sizes?.find((size) => size.slug === props.value);
  const resolve = (token: string) => props.sizes?.find((size) => size.slug === token)?.value ?? token;
  const step = (from: string, steps: number) => stepMeasurement(from, steps, { ...props, resolve });
  function commit(next: string) {
    setDraft(null);
    if (next !== props.value) props.onChange(next);
  }

  // The label is drawn by whoever uses the field, so it is found through it.
  const latest = useRef({ value: props.value, step, commit });
  latest.current = { value: props.value, step, commit };
  useEffect(() => {
    const label = input.current?.labels?.[0];
    if (!label) return;
    let drag: { pointer: number; x: number; from: string; moved: boolean } | null = null;
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || (event.target as Element).closest("button, input, select")) return;
      drag = { pointer: event.pointerId, x: event.clientX, from: latest.current.value, moved: false };
      label.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointer) return;
      const steps = Math.trunc((event.clientX - drag.x) / PIXELS_PER_STEP);
      if (!steps && !drag.moved) return;
      if (!drag.moved) beginDrag();
      drag.moved = true;
      const next = steps ? latest.current.step(drag.from, steps * (event.shiftKey ? 10 : 1)) : drag.from;
      if (next !== null) latest.current.commit(next);
    };
    const up = () => {
      if (drag?.moved) {
        endDrag();
        // Releasing on the label would also press it. The field stays without
        // focus so that Ctrl+Z takes back the drag, not typing in the field.
        const press = (event: Event) => event.preventDefault();
        label.addEventListener("click", press, { once: true });
        setTimeout(() => label.removeEventListener("click", press));
      }
      drag = null;
    };
    label.dataset.drag = "";
    label.addEventListener("pointerdown", down);
    label.addEventListener("pointermove", move);
    label.addEventListener("pointerup", up);
    label.addEventListener("pointercancel", up);
    return () => {
      if (drag?.moved) endDrag();
      delete label.dataset.drag;
      label.removeEventListener("pointerdown", down);
      label.removeEventListener("pointermove", move);
      label.removeEventListener("pointerup", up);
      label.removeEventListener("pointercancel", up);
    };
  }, [props.id]);

  const units = unitsFor(props.kind);
  const unit = unitOf(props.value);
  const shown = named ? named.slug : unit && units.includes(unit) ? unit : "";
  return (<>
    <div className="measurement-input">
      <input
        ref={input} id={props.id} type="text" placeholder={props.place} autoComplete="off" spellCheck={false}
        data-unit={units.length ? "" : undefined} data-named={named ? "" : undefined} title={named ? `${named.name} (${named.value})` : undefined}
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
          if (!["ArrowUp", "ArrowDown"].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
          event.preventDefault();
          const next = step(props.value, (event.key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? 10 : 1));
          if (next !== null) commit(next);
        }}
      />
      {units.length > 0 && <select className="measurement-unit" value={shown} aria-label={text(props.sizes?.length ? "style.unitOrSize" : "style.unit", { label: props.label })}
        title={text(props.sizes?.length ? "style.unitOrSize" : "style.unit", { label: props.label })}
        onChange={(event) => {
          const picked = event.target.value;
          if (props.sizes?.some((size) => size.slug === picked)) return commit(picked);
          const from = props.value ? resolve(props.value) : acceptsMeasurement(props.fallback ?? "", props.kind) ? resolve(props.fallback ?? "") : "";
          commit(convertUnit(from, picked) ?? `0${picked}`);
        }}>
        {!shown && <option value="" disabled hidden />}
        <optgroup label={text("style.units")}>{units.map((name) => <option key={name} value={name}>{name}</option>)}</optgroup>
        {!!props.sizes?.length && <optgroup label={text("style.siteSizes")}>
          {props.sizes.map((size) => <option key={size.slug} value={size.slug}>{size.name} ({size.value})</option>)}
        </optgroup>}
      </select>}
    </div>
    {refused && <small id={`${props.id}-refused`} className="measurement-refused" role="status">{text(refusals[props.kind])}</small>}
  </>);
}
