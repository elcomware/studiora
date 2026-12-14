import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { maxColumns, weightedColumns } from "./columnWidths";

export function ColumnRatioField({ adding, onApply }: { adding: boolean; onApply: (id: string) => void }) {
  const { number, text } = useText();
  const id = useId();
  const [mode, setMode] = useState<"equal" | "weighted">("equal");
  const [count, setCount] = useState("2");
  const [weights, setWeights] = useState("");
  const valid = mode === "equal" || weightedColumns(weights) !== null;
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
          <select id={`${id}-count`} value={count} onChange={(e) => setCount(e.target.value)}>
            {Array.from({ length: maxColumns }, (_, i) => <option key={i} value={i + 1}>{number.format(i + 1)}</option>)}
          </select>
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
