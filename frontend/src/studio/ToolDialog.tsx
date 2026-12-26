import { createContext, useContext, useId, useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ModalSurface } from "../ModalSurface";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon, type IconName } from "./icons";
import "./tool-dialog.css";

const DraftActions = createContext<HTMLDivElement | null>(null);

// Staged tool content owns its validation and Apply handler. The shell
// owns the fixed footer so scrolling the preview cannot hide that action.
export function ToolDraftActions({ children }: { children: ReactNode }) {
  const target = useContext(DraftActions);
  return target ? createPortal(children, target) : null;
}

// The shell distinguishes a quick question from a settings form or a gallery.
// Only the body scrolls: the title, dismissal and any status or actions remain available.
export function ToolDialog(props: {
  title: string;
  hint?: string;
  size?: "compact" | "standard" | "settings" | "gallery" | "writing" | "workspace";
  className?: string;
  dismissOnBackdrop?: boolean;
  icon?: IconName;
  stable?: boolean;
  focusId?: string;
  refocusClose?: boolean;
  onClose: () => void;
  closeDisabled?: boolean;
  status?: ReactNode;
  actions?: ReactNode;
  draftActions?: boolean;
  /** Changes are kept as they are made, so the dialog ends with Done. */
  done?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const [draftActions, setDraftActions] = useState<HTMLDivElement | null>(null);
  const { text } = useText();
  const hint = props.hint ?? (props.status ? text("tool.autosave") : undefined);
  const label = text("common.close");
  const actions = props.actions ?? (props.draftActions
    ? <button type="button" disabled={props.closeDisabled} onClick={props.onClose}>{text("common.cancel")}</button> : props.done || props.status
    ? <button type="button" disabled={props.closeDisabled} onClick={props.onClose}>{text("common.done")}</button> : undefined);
  useLayoutEffect(() => {
    if (props.refocusClose) document.getElementById(`${id}-close`)?.focus({ preventScroll: true });
  }, [id, props.refocusClose]);
  return (
    <ModalSurface
      className={`studio-tool-dialog studio-tool-${props.size ?? "standard"}${props.stable ? " studio-tool-stable" : ""}${props.className ? ` ${props.className}` : ""}`}
      labelledBy={`${id}-title`}
      describedBy={hint ? `${id}-hint` : undefined}
      focusId={props.focusId ?? `${id}-close`}
      dismissOnBackdrop={props.dismissOnBackdrop}
      onDismiss={props.onClose}
      fallbackFocus={() => document.querySelector<HTMLElement>('.ribbon [role="tab"][aria-selected="true"]')}
    >
      <header className="studio-tool-header">
        {props.icon && <span className="studio-tool-icon"><Icon name={props.icon} size={20} /></span>}
        <div className="studio-tool-heading">
          <h2 id={`${id}-title`}>{props.title}</h2>
          {hint && <p id={`${id}-hint`}>{hint}</p>}
        </div>
        <button id={`${id}-close`} className="studio-tool-close" type="button" aria-label={label} title={label} disabled={props.closeDisabled} onClick={props.onClose}>
          <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <path d="m4 4 8 8m0-8-8 8" />
          </svg>
        </button>
      </header>
      <div className="studio-tool-body">
        <DraftActions.Provider value={draftActions}>{props.children}</DraftActions.Provider>
      </div>
      {(props.status || actions || props.draftActions) && (
        <footer className="studio-tool-footer">
          {props.status && <div className="studio-tool-status">{props.status}</div>}
          {(actions || props.draftActions) && <div className="studio-tool-actions" ref={props.draftActions ? setDraftActions : undefined}>{actions}</div>}
        </footer>
      )}
    </ModalSurface>
  );
}
