import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import { RichText, richCommand, type RichColour } from "./richtext";
import { ToolDialog } from "./ToolDialog";
import "./text-writing.css";

export type WritingValue = { text: string; rich: string };
export const inlineTextTypes = new Set(["heading", "paragraph", "list-item"]);
export type WritingCommand = "bold" | "italic" | "link";

export function WritingTools({ onCommand }: { onCommand: (command: WritingCommand) => void }) {
  const { text } = useText();
  return (
    <div className="writing-tools" role="group" aria-label={text("writing.format")}>
      {(["bold", "italic", "link"] as const).map(command =>
        <button key={command} type="button" title={text(`writing.${command}`)} aria-label={text(`writing.${command}`)}
          onPointerDown={event => event.preventDefault()} onClick={() => onCommand(command)}>
          <Icon name={command} size={15} />
        </button>
      )}
    </div>
  );
}

export function TextWritingDialog(props: {
  value: WritingValue;
  colours: RichColour[];
  required: boolean;
  closeBlocked?: boolean;
  onDraftChange?: (value: WritingValue) => void;
  onApply: (value: WritingValue) => void;
  onClose: () => void;
}) {
  const { text } = useText();
  const id = useId();
  const [draft, setDraft] = useState(props.value);
  const invalid = props.required && !draft.text.trim();
  return (
    <ToolDialog title={text("writing.title")} hint={text("writing.hint")} icon="bold" size="gallery" stable
      focusId={id} onClose={props.onClose}
      status={props.closeBlocked ? <span role="alert">{text("writing.applyBeforeClosing")}</span> :
        invalid ? <span role="status">{text("writing.textRequired")}</span> : undefined}
      actions={<>
        <button type="button" onClick={props.onClose}>{text("common.cancel")}</button>
        <button type="button" className="primary" disabled={invalid} onClick={() => props.onApply(draft)}>{text("writing.apply")}</button>
      </>}>
      <div className="writing-expanded">
        <WritingTools onCommand={richCommand} />
        <RichText id={id} label={text("writing.text")} text={draft.text} rich={draft.rich}
          colours={props.colours} hideHelp onChange={(text, rich) => {
            const next = { text, rich };
            setDraft(next);
            props.onDraftChange?.(next);
          }} />
      </div>
    </ToolDialog>
  );
}
