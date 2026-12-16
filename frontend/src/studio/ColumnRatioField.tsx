import { useEffect, useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { maxColumns, weightedColumns } from "./columnWidths";

export function ColumnRatioField({ adding, currentCount, onApply }: { adding: boolean; currentCount?: number; onApply: (id: string) => void }) {
  const { number, text } = useText();
  const id = useId();
  const [mode, setMode] = useState<"equal" | "weighted">("equal");
  const [count, setCount] = useState(() => String(currentCount ?? 2));
  useEffect(() => { if (currentCount !== undefined) setCount(String(currentCount)); }, [currentCount]);
  const [weights, setWeights] = useState("");
  const validCount = /^[1-9][0-9]*$/.test(count) && Number(count) <= maxColumns;
  const valid = mode === "equal" ? validCount : weightedColumns(weights) !== null;
  const apply = () => { if (valid) onApply(mode === "equal" ? `equal:${count}` : `ratio:${weights}`); };
  return (
    <details className="custom-columns">
      <summary>{text("containers.custom")}</summary>
      <div className="field compact">
        <label htmlFor={`${id}-mode`}>{text("containers.widths")}</label>
        <select id={`${id}-mode`} value={mode} onChange={(e) => setMode(e.target.value === "weighted" ? "weighted" : "equal")}>
          <option value="equal">{text("containers.equal")}</option>
          <option value="weighted">{text("containers.proportional")}</option>
        </select>
      </div>
      {mode === "equal" ? (
        <div className="field compact">
          <label htmlFor={`${id}-count`}>{text("containers.count")}</label>
          {adding ? (
            <select id={`${id}-count`} value={count} onChange={(e) => setCount(e.target.value)}>
              {Array.from({ length: maxColumns }, (_, i) => <option key={i} value={i + 1}>{number.format(i + 1)}</option>)}
            </select>
          ) : <>
            <input id={`${id}-count`} type="number" inputMode="numeric" min={1} max={maxColumns} step={1}
              aria-invalid={count !== "" && !validCount} aria-describedby={`${id}-count-help`}
              value={count} onChange={(event) => setCount(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); apply(); } }} />
            <small id={`${id}-count-help`} className="muted">{text("containers.countHelp", { max: number.format(maxColumns) })}</small>
          </>}
        </div>
      ) : (
        <div className="field compact">
          <label htmlFor={`${id}-ratios`}>{text("containers.weights")}</label>
          <input id={`${id}-ratios`} value={weights} placeholder="1:4" aria-describedby={`${id}-help`}
            aria-invalid={weights !== "" && !valid}
            onChange={(e) => setWeights(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} />
          <small id={`${id}-help`} className="muted">{text("containers.weightsHelp")}</small>
        </div>
      )}
      <button type="button" disabled={!valid} onClick={apply}>
        {text(adding ? "containers.addCustom" : "containers.applyCustom")}
      </button>
    </details>
  );
}
