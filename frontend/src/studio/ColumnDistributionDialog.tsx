import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ToolDialog } from "./ToolDialog";
import { distributedWidths, type DistributionPlan } from "./columnDistribution";

export function ColumnDistributionDialog({ plan, stale, onCancel, onApply }: {
  plan: DistributionPlan; stale: boolean; onCancel: () => void;
  onApply: (selected: number[]) => void;
}) {
  const id = useId();
  const [selected, setSelected] = useState<number[]>([]);
  const { text, number } = useText();
  return <ToolDialog title={text("columnDistribution.title")} hint={text("columnDistribution.hint")} size="compact"
    icon="columns" focusId={`${id}-cancel`} onClose={onCancel} actions={<>
      <button id={`${id}-cancel`} type="button" onClick={onCancel}>{text("common.cancel")}</button>
      <button type="button" className="primary" disabled={stale || !distributedWidths(plan, selected)}
        onClick={() => onApply(selected)}>{text("columnDistribution.apply")}</button>
    </>}>
    {stale ? <p role="alert">{text("inspector.mergeColumnsStale")}</p> :
      <fieldset className="choices">
        <legend>{text("columnDistribution.pick")}</legend>
        {plan.widths.map((value, index) => <label className="choice" key={index}>
          <input type="checkbox" checked={selected.includes(index)} onChange={event =>
            setSelected(event.target.checked ? [...selected, index] : selected.filter(value => value !== index))} />
          {text("columnDistribution.numbered", {
            column: number.format(index + 1),
            width: new Intl.NumberFormat(number.resolvedOptions().locale, { style: "percent", maximumFractionDigits: 3 }).format(value / 100_000),
          })}
        </label>)}
      </fieldset>}
  </ToolDialog>;
}
