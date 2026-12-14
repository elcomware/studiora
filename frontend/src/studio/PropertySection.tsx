import { type ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export function PropertySection(props: {
  title: string;
  icon: IconName;
  summary?: string;
  open?: boolean;
  onOpen?: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <details className="property-section" open={props.open}
      onToggle={props.onOpen ? (e) => {
        if (e.currentTarget.open !== props.open) props.onOpen?.(e.currentTarget.open);
      } : undefined}>
      <summary>
        <Icon name={props.icon} size={14} />
        <span>{props.title}</span>
        {props.summary && <small>{props.summary}</small>}
        <Icon name="forward" size={12} />
      </summary>
      <div className="property-section-fields">{props.children}</div>
    </details>
  );
}
