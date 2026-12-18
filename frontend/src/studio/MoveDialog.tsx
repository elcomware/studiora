import { ToolDialog } from "./ToolDialog";
import { useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { getNode, moveDestinations, parsePath, scopeLabel, spec, type Doc, type MoveDestination } from "./doc";

export function MoveDialog({ design, source, onMove }: { design: Doc; source: string; onMove: (destination: MoveDestination) => void }) {
  const { text, caption, number } = useText();
  const options = useMemo(() => moveDestinations(design, source), [design, source]);
  const [choice, setChoice] = useState("");
  const label = (path: string) => {
    const node = getNode(design, path);
    const parsed = parsePath(path);
    if (!node) return parsed ? scopeLabel(design, parsed) : path;
    const kind = caption(spec(node.type)?.label ?? node.type);
    const content = (node.props?.text || node.props?.label)?.trim().replace(/\s+/g, " ").slice(0, 55);
    const order = parsed?.indexes.map((i) => number.format(i + 1)).join(".");
    return `${order} · ${kind}${content ? ": " + content : ""}`;
  };
  return options.length ? (
    <form className="move-dialog-form" onSubmit={(event) => {
      event.preventDefault();
      if (choice && options[Number(choice)]) onMove(options[Number(choice)]);
    }}>
      <label htmlFor="move-destination">{text("move.destination")}</label>
      <select id="move-destination" value={choice} onChange={(event) => setChoice(event.target.value)}>
        <option value="">{text("move.chooseDestination")}</option>
        {options.map(({ path, position }, i) => <option key={path + position} value={i}>
          {text(position === "inside" ? "move.inside" : position === "before" ? "move.before" : "move.after", { name: label(path) })}
        </option>)}
      </select>
      <button type="submit" className="primary" disabled={!choice}>{text("move.apply")}</button>
    </form>
  ) : <p role="status">{text("move.none")}</p>;
}

export default function MoveTool(props: Parameters<typeof MoveDialog>[0] & { stale: boolean; onClose: () => void }) {
  const { text } = useText();
  return <ToolDialog title={text("move.title")} hint={text("move.hint")} size="compact" icon="columns" focusId="move-destination"
    onClose={props.onClose} status={null}>
    {props.stale ? <p role="alert">{text("move.invalid")}</p> : <MoveDialog {...props} />}
  </ToolDialog>;
}
