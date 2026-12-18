import { useText } from "../i18n/InterfaceLanguage";
import type { BrowserDraft } from "./browserDrafts";
import { ToolDialog } from "./ToolDialog";

export default function BrowserDraftChooser({ drafts, onOpen, onClose }: {
  drafts: BrowserDraft[]; onOpen: (draft: BrowserDraft) => void; onClose: () => void;
}) {
  const { text, dateTime } = useText();
  return <ToolDialog title={text("studio.browserDrafts")} hint={text("studio.browserDraftsHint")} icon="file" onClose={onClose}>
    <ul className="history-list">
      {drafts.map(draft => <li key={draft.key}>
        <span>{dateTime.format(new Date(draft.at))}</span>
        <button type="button" className="btn" onClick={() => onOpen(draft)}>{text("history.editDraft")}</button>
      </li>)}
    </ul>
  </ToolDialog>;
}
