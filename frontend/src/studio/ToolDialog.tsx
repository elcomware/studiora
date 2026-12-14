import { useId, type ReactNode } from "react";
import { ModalSurface } from "../ModalSurface";
import { useText } from "../i18n/InterfaceLanguage";

// One shell for ribbon tools. A tool edits the same document as the
// inspector; closing the dialog does not roll back an already applied edit.
export function ToolDialog(props: {
  title: string;
  hint?: string;
  focusId?: string;
  onClose: () => void;
  status: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const { text } = useText();
  return (
    <ModalSurface
      className="studio-tool-dialog"
      labelledBy={`${id}-title`}
      describedBy={`${id}-hint`}
      focusId={props.focusId ?? `${id}-close`}
      onDismiss={props.onClose}
      fallbackFocus={() => document.querySelector<HTMLElement>('.ribbon [role="tab"][aria-selected="true"]')}
    >
      <header className="studio-tool-header">
        <div>
          <h2 id={`${id}-title`}>{props.title}</h2>
          <p id={`${id}-hint`} className="muted small">{props.hint ?? text("tool.autosave")}</p>
        </div>
        <button id={`${id}-close`} type="button" onClick={props.onClose}>{text("common.close")}</button>
      </header>
      <div className="studio-tool-body">{props.children}</div>
      <footer className="studio-tool-status">{props.status}</footer>
    </ModalSurface>
  );
}
