import type { ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import { isDesign, usePaidTools, type PaidThing } from "./paidTools";
import "./paid-note.css";

/** One line in place of something paid. A click tells which plans hold it. */
export function PaidNote({ tool, children }: { tool: PaidThing; children?: ReactNode }) {
  const { text } = useText();
  const { state, show } = usePaidTools();
  if (state !== "locked" && !isDesign(tool) && tool !== "languages") return null;
  return <button type="button" className="paid-note" data-paid-tool={tool} aria-haspopup="dialog" onClick={() => show(tool)}>
    <Icon name="lock" size={14} /><span>{children && <strong>{children}</strong>} {text("ribbon.paid")}</span><Icon name="forward" size={12} />
  </button>;
}
