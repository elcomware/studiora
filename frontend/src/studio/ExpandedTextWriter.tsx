import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { RichText, richCommand, type RichColour } from "./richtext";
import { ToolDialog } from "./ToolDialog";
import { useNativeWriterCheckpoint } from "./useNativeWriterCheckpoint";
import type { DNode } from "./doc";
import { WritingTools, type WritingValue } from "./TextWriting";

export function ExpandedTextWriter(props: {
  value: WritingValue;
  journalScope?: readonly [string | undefined, {path: string; node: DNode; base: {revision: number}}];
  colours: RichColour[];
  required: boolean;
  closeBlocked?: boolean;
  closeNotice?: string;
  onDraftChange?: (value: WritingValue) => void;
  onApply: (value: WritingValue) => void;
  onClose: () => void;
}) {
  const { text, locale } = useText();
  const id = useId();
  const [draft, setDraft] = useState(props.value);
  const [project, anchor] = props.journalScope ?? [];
  const journal = useNativeWriterCheckpoint(anchor ? { project, path: anchor.path, node: anchor.node, revision: anchor.base.revision } : undefined);
  const cancel = () => { journal.finish("cancel"); props.onClose(); };
  const invalid = props.required && !draft.text.trim();
  return (
    <ToolDialog title={text("writing.title")} hint={text("writing.hint")} icon="bold" size="gallery" stable
      focusId={id} onClose={cancel}
      status={props.closeNotice || props.closeBlocked ? <span role="alert">{props.closeNotice || text("writing.applyBeforeClosing")}</span> :
        invalid ? <span role="status">{text("writing.textRequired")}</span> :
        journal.kept ? <span role="status" data-private-writer-status>{locale === "fr" ? "Copie privée conservée sur cet ordinateur" : "Private copy kept on this computer"}</span> : undefined}
      actions={<>
        <button type="button" onClick={cancel}>{text("common.cancel")}</button>
        <button type="button" className="primary" disabled={invalid} onClick={() => { journal.finish("apply"); props.onApply(draft); }}>{text("writing.apply")}</button>
      </>}>
      <div className="writing-expanded">
        <WritingTools onCommand={richCommand} />
        <RichText id={id} label={text("writing.text")} text={draft.text} rich={draft.rich}
          colours={props.colours} hideHelp onChange={(text, rich) => {
            const next = { text, rich };
            setDraft(next);
            journal.edit(next);
            props.onDraftChange?.(next);
          }} />
      </div>
    </ToolDialog>
  );
}

export default ExpandedTextWriter;
