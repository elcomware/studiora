import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ToolDialog } from "./ToolDialog";
import type { ColumnContentChoice, ColumnRemoval } from "./columnRemoval";

export function ColumnRemovalDialog({ plan, stale, onCancel, onRemove }: {
  plan: ColumnRemoval;
  stale: boolean;
  onCancel: () => void;
  onRemove: (choice: ColumnContentChoice) => void;
}) {
  const id = useId();
  const { text, number } = useText();
  const [action, setAction] = useState<ColumnContentChoice["action"]>("merge");
  const [destination, setDestination] = useState("");
  const cancel = `${id}-cancel`;
  const remove = () => {
    if (stale) return;
    if (action === "move") {
      if (destination !== "" && plan.destinations.includes(Number(destination))) {
        onRemove({ action, destination: Number(destination) });
      }
    } else onRemove({ action });
  };
  return (
    <ToolDialog title={text("columnRemove.title")} hint={text("columnRemove.hint")} size="compact"
      icon="columns" focusId={cancel} onClose={onCancel} actions={<>
        <button id={cancel} type="button" onClick={onCancel}>{text("common.cancel")}</button>
        <button type="button" className={action === "delete" ? "danger" : "primary"}
          disabled={stale || (action === "move" && destination === "")} onClick={remove}>
          {text(action === "delete" ? "columnRemove.deleteApply" : "columnRemove.apply")}
        </button>
      </>}>
      {stale ? <p role="alert">{text("inspector.mergeColumnsStale")}</p> : <>
        <fieldset className="choices">
          <legend>{text("columnRemove.choices")}</legend>
          {(["merge", "move", "delete"] as const).map(option => <label className="choice" key={option}>
            <input type="radio" name={id} checked={action === option} onChange={() => setAction(option)} />
            {text(option === "merge" ? (plan.neighbor < plan.index ? "columnRemove.mergeBefore" : "columnRemove.mergeAfter") :
              option === "move" ? "columnRemove.move" : "columnRemove.delete")}
          </label>)}
          {action === "move" && <label className="field compact" htmlFor={`${id}-target`}>
            {text("columnRemove.destination")}
            <select id={`${id}-target`} value={destination} onChange={event => setDestination(event.target.value)}>
              <option value="">{text("columnRemove.choose")}</option>
              {plan.destinations.map(index => <option key={index} value={index}>
                {text("columnRemove.numbered", { number: number.format(index + 1) })}
              </option>)}
            </select>
          </label>}
        </fieldset>
        <p className="muted small">{text("inspector.mergeColumnsUndo")}</p>
      </>}
    </ToolDialog>
  );
}

export default ColumnRemovalDialog;
