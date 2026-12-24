import { useId, useState, type ReactNode } from "react";
import { Icon } from "./icons";

export function SettingHelp({ children, label, help, id }: {
  children: ReactNode;
  label: string;
  help: ReactNode;
  id?: string;
}) {
  const generated = useId();
  const note = id ?? generated;
  const [open, setOpen] = useState(false);
  return <div className="setting-help">
    <div className="setting-help-heading">
      {children}
      <button type="button" className="setting-help-trigger" aria-label={label} aria-controls={note} aria-expanded={open}
        onClick={() => setOpen(value => !value)} onKeyDown={event => {
          if (open && event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          }
        }}><Icon name="help" size={14} /></button>
    </div>
    <div className="setting-help-note" id={note} hidden={!open}>{help}</div>
  </div>;
}
