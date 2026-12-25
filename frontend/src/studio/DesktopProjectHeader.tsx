import type { ReactNode } from "react";
import brandMark from "../assets/studiora-mark.png";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import "./desktop-project-header.css";

export default function DesktopProjectHeader(props: {
  name: string; target: string; onBack: () => void;
  shortcuts: ReactNode; status: ReactNode; drafts: ReactNode;
  onSaveRecovered?: () => void;
}) {
  const { text } = useText();
  return <header className="quickbar studio-project-bar">
    <div className="project-shortcuts">
      <img className="window-mark" src={brandMark} alt="" height={16} />
      <button className="back" onClick={props.onBack} title={text("studio.backTip")}>{text("studio.back")}</button>
      <div className="project-editing-actions">{props.shortcuts}</div>
    </div>
    <div className="project-identity" title={props.name}>
      <img className="app-icon" src={brandMark} alt="" height={16} />
      <strong>{props.name}</strong>
    </div>
    <div className="project-save-state">
      {props.status}
      {props.drafts}
      {props.onSaveRecovered && <button className="project-recovery-save" type="button" onClick={props.onSaveRecovered}
        title={text("studio.recovered")}><Icon name="save" size={14} /> {text("file.save")}</button>}
      <span className="badge project-target" title={text("studio.homeCMSHint")}>{props.target}</span>
    </div>
  </header>;
}
