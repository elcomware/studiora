import type { ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import { usePaidTools, type PaidTool } from "./paidTools";
import "./paid-note.css";

/** One line in place of the settings of a paid tool. It opens the card that
 * tells what the tool does and which plans hold it. */
export function PaidNote({ tool, children }: { tool: PaidTool; children?: ReactNode }) {
  const { text } = useText();
  const { state, show } = usePaidTools();
  if (state !== "locked") return null;
  return <button type="button" className="paid-note" data-paid-tool={tool} aria-haspopup="dialog" onClick={() => show(tool)}>
    <Icon name="lock" size={14} /><span>{children && <strong>{children}</strong>} {text("ribbon.paid")}</span><Icon name="forward" size={12} />
  </button>;
}
