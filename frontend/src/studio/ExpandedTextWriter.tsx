import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { RichText, richCommand, type RichColour } from "./richtext";
import { ToolDialog } from "./ToolDialog";
import { WritingTools, type WritingValue } from "./TextWriting";

export function ExpandedTextWriter(props: {
  value: WritingValue;
  colours: RichColour[];
  required: boolean;
  closeBlocked?: boolean;
  closeNotice?: string;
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
      status={props.closeNotice || props.closeBlocked ? <span role="alert">{props.closeNotice || text("writing.applyBeforeClosing")}</span> :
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

export default ExpandedTextWriter;
